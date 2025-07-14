// Edge Runtime compatible rate limiter
// Simplified version without Redis dependency for middleware

import { logEdgeSecurityEvent, logEdgeError, edgeRateLimitLogger } from './edge-logger';

// Rate limit configurations for different endpoint types
export const EDGE_RATE_LIMITS = {
  // Authentication endpoints - stricter limits
  auth: {
    requests: 15,
    window: 60000, // 1 minute in ms
  },
  // Media upload endpoints - moderate limits
  media: {
    requests: 20,
    window: 60000, // 1 minute in ms
  },
  // General API endpoints - higher limits
  api: {
    requests: 100,
    window: 60000, // 1 minute in ms
  },
  // Search endpoints - very high limits
  search: {
    requests: 200,
    window: 60000, // 1 minute in ms
  },
} as const;

// Rate limiting result interface
export interface EdgeRateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  blocked: boolean;
  reason?: string;
  identifier: string;
}

// In-memory store for edge runtime (resets on each deployment)
class EdgeMemoryStore {
  private store = new Map<string, { count: number; resetTime: number }>();

  async check(
    identifier: string, 
    limitType: keyof typeof EDGE_RATE_LIMITS
  ): Promise<EdgeRateLimitResult> {
    const now = Date.now();
    const config = EDGE_RATE_LIMITS[limitType];
    const key = `${limitType}:${identifier}`;
    
    const record = this.store.get(key);
    
    if (!record || now > record.resetTime) {
      // Reset or create new record
      this.store.set(key, { count: 1, resetTime: now + config.window });
      return {
        success: true,
        limit: config.requests,
        remaining: config.requests - 1,
        reset: now + config.window,
        blocked: false,
        identifier,
      };
    }
    
    if (record.count >= config.requests) {
      return {
        success: false,
        limit: config.requests,
        remaining: 0,
        reset: record.resetTime,
        blocked: true,
        reason: "Rate limit exceeded",
        identifier,
      };
    }
    
    // Increment counter
    record.count++;
    this.store.set(key, record);
    
    return {
      success: true,
      limit: config.requests,
      remaining: config.requests - record.count,
      reset: record.resetTime,
      blocked: false,
      identifier,
    };
  }
  
  // Clean up old entries periodically (called manually since setInterval isn't reliable in edge)
  cleanup(): void {
    const now = Date.now();
    for (const [key, record] of this.store.entries()) {
      if (now > record.resetTime) {
        this.store.delete(key);
      }
    }
  }
}

const edgeStore = new EdgeMemoryStore();

/**
 * Check rate limit for edge runtime
 */
export async function checkEdgeRateLimit(
  identifier: string,
  limitType: keyof typeof EDGE_RATE_LIMITS,
  context?: Record<string, unknown>
): Promise<EdgeRateLimitResult> {
  try {
    const result = await edgeStore.check(identifier, limitType);
    
    // Log rate limit events
    if (!result.success) {
      logEdgeSecurityEvent('rate_limit_exceeded', {
        identifier,
        limitType,
        limit: result.limit,
        remaining: result.remaining,
        reset: result.reset,
        ...context,
      });
    }
    
    return result;
  } catch (error) {
    logEdgeError(error as Error, {
      action: 'edge_rate_limit_check',
      identifier,
      limitType,
      ...context,
    });
    
    // On error, allow the request but log the issue
    return {
      success: true,
      limit: EDGE_RATE_LIMITS[limitType].requests,
      remaining: EDGE_RATE_LIMITS[limitType].requests - 1,
      reset: Date.now() + EDGE_RATE_LIMITS[limitType].window,
      blocked: false,
      identifier,
      reason: 'Rate limiter error - request allowed',
    };
  }
}

/**
 * Get rate limit identifier from request (edge compatible)
 */
export function getEdgeRateLimitIdentifier(
  request: Request,
  userId?: string,
  fallbackToIp = true
): string {
  // Prefer user ID for authenticated requests
  if (userId) {
    return `user:${userId}`;
  }
  
  // Use IP address as fallback
  if (fallbackToIp) {
    const forwardedFor = request.headers.get('x-forwarded-for');
    const realIp = request.headers.get('x-real-ip');
    const ip = forwardedFor?.split(',')[0] || realIp || 'unknown';
    return `ip:${ip}`;
  }
  
  return 'anonymous';
}

/**
 * Middleware wrapper for edge rate limiting
 */
export function withEdgeRateLimit(
  limitType: keyof typeof EDGE_RATE_LIMITS,
  options: {
    skipCondition?: (request: Request) => boolean;
  } = {}
) {
  return async function edgeRateLimitMiddleware(
    request: Request,
    handler: () => Promise<Response>
  ): Promise<Response> {
    // Skip rate limiting if condition is met
    if (options.skipCondition?.(request)) {
      return handler();
    }
    
    try {
      // Get rate limit identifier
      const identifier = getEdgeRateLimitIdentifier(request);
      
      // Check rate limit
      const result = await checkEdgeRateLimit(identifier, limitType, {
        endpoint: new URL(request.url).pathname,
        method: request.method,
        userAgent: request.headers.get('user-agent'),
      });
      
      if (!result.success) {
        // Return rate limit exceeded response
        return new Response(
          JSON.stringify({
            error: 'Rate limit exceeded',
            message: result.reason || 'Too many requests',
            limit: result.limit,
            remaining: result.remaining,
            reset: result.reset,
          }),
          {
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'X-RateLimit-Limit': result.limit.toString(),
              'X-RateLimit-Remaining': result.remaining.toString(),
              'X-RateLimit-Reset': result.reset.toString(),
              'Retry-After': Math.ceil((result.reset - Date.now()) / 1000).toString(),
            },
          }
        );
      }
      
      // Add rate limit headers to successful responses
      const response = await handler();
      
      response.headers.set('X-RateLimit-Limit', result.limit.toString());
      response.headers.set('X-RateLimit-Remaining', result.remaining.toString());
      response.headers.set('X-RateLimit-Reset', result.reset.toString());
      
      return response;
    } catch (error) {
      logEdgeError(error as Error, {
        action: 'edge_rate_limit_middleware',
        endpoint: new URL(request.url).pathname,
        method: request.method,
      });
      
      // On error, proceed with the request
      return handler();
    }
  };
}

/**
 * Get rate limit type based on endpoint (edge compatible)
 */
export function getEdgeRateLimitType(pathname: string): keyof typeof EDGE_RATE_LIMITS {
  if (pathname.includes('/auth/') || pathname.includes('/login')) {
    return 'auth';
  }
  
  if (pathname.includes('/media/') || pathname.includes('/upload')) {
    return 'media';
  }
  
  if (pathname.includes('/search') || pathname.includes('/memorials')) {
    return 'search';
  }
  
  return 'api';
}

/**
 * Cleanup old rate limit data (call manually in edge runtime)
 */
export function cleanupEdgeRateLimit(): void {
  try {
    edgeStore.cleanup();
    edgeRateLimitLogger.debug('Edge rate limit data cleaned up');
  } catch (error) {
    logEdgeError(error as Error, {
      action: 'cleanup_edge_rate_limit',
    });
  }
}

const edgeRateLimiter = {
  checkEdgeRateLimit,
  getEdgeRateLimitIdentifier,
  withEdgeRateLimit,
  getEdgeRateLimitType,
  cleanupEdgeRateLimit,
};

export default edgeRateLimiter;