import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { logSecurityEvent, logError } from '@/lib/logger';

// Redis connection configuration
const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : undefined;

// Fallback in-memory store for development
const memoryStore = new Map<string, { count: number; resetTime: number }>();

// Rate limit configurations for different endpoint types
export const RATE_LIMITS = {
  // Authentication endpoints - stricter limits
  auth: {
    requests: 15,
    window: "1 m" as const,
    blockDuration: "15 m" as const,
  },
  // Media upload endpoints - moderate limits
  media: {
    requests: 20,
    window: "1 m" as const,
    blockDuration: "5 m" as const,
  },
  // General API endpoints - higher limits
  api: {
    requests: 100,
    window: "1 m" as const,
    blockDuration: "1 m" as const,
  },
  // Search endpoints - very high limits
  search: {
    requests: 200,
    window: "1 m" as const,
    blockDuration: "30 s" as const,
  },
} as const;

// Rate limiting result interface
export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  blocked: boolean;
  reason?: string;
  identifier: string;
}

// Rate limiter instances
const rateLimiters = {
  auth: redis ? new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(RATE_LIMITS.auth.requests, RATE_LIMITS.auth.window),
    analytics: true,
    prefix: "ratelimit:auth",
  }) : null,
  
  media: redis ? new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(RATE_LIMITS.media.requests, RATE_LIMITS.media.window),
    analytics: true,
    prefix: "ratelimit:media",
  }) : null,
  
  api: redis ? new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(RATE_LIMITS.api.requests, RATE_LIMITS.api.window),
    analytics: true,
    prefix: "ratelimit:api",
  }) : null,
  
  search: redis ? new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(RATE_LIMITS.search.requests, RATE_LIMITS.search.window),
    analytics: true,
    prefix: "ratelimit:search",
  }) : null,
};

// Memory-based rate limiting fallback
class MemoryRateLimiter {
  private store = memoryStore;
  private limits = RATE_LIMITS;

  async check(identifier: string, limitType: keyof typeof RATE_LIMITS): Promise<RateLimitResult> {
    const now = Date.now();
    const config = this.limits[limitType];
    const windowMs = this.parseTimeWindow(config.window);
    const key = `${limitType}:${identifier}`;
    
    const record = this.store.get(key);
    
    if (!record || now > record.resetTime) {
      // Reset or create new record
      this.store.set(key, { count: 1, resetTime: now + windowMs });
      return {
        success: true,
        limit: config.requests,
        remaining: config.requests - 1,
        reset: now + windowMs,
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

  private parseTimeWindow(window: string): number {
    const match = window.match(/(\d+)\s*([smh])/);
    if (!match) return 60000; // Default to 1 minute
    
    const [, num, unit] = match;
    const value = parseInt(num, 10);
    
    switch (unit) {
      case 's': return value * 1000;
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      default: return 60000;
    }
  }
  
  // Clean up old entries periodically
  cleanup() {
    const now = Date.now();
    for (const [key, record] of this.store.entries()) {
      if (now > record.resetTime) {
        this.store.delete(key);
      }
    }
  }
}

const memoryLimiter = new MemoryRateLimiter();

// Clean up memory store every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    memoryLimiter.cleanup();
  }, 5 * 60 * 1000);
}

/**
 * Check rate limit for a given identifier and limit type
 */
export async function checkRateLimit(
  identifier: string,
  limitType: keyof typeof RATE_LIMITS,
  context?: Record<string, unknown>
): Promise<RateLimitResult> {
  try {
    const rateLimiter = rateLimiters[limitType];
    let result: RateLimitResult;
    
    if (rateLimiter) {
      // Use Redis-based rate limiter
      const { success, limit, remaining, reset } = await rateLimiter.limit(identifier);
      
      result = {
        success,
        limit,
        remaining,
        reset,
        blocked: !success,
        reason: success ? undefined : "Rate limit exceeded",
        identifier,
      };
    } else {
      // Fallback to memory-based rate limiter
      result = await memoryLimiter.check(identifier, limitType);
    }
    
    // Log rate limit events
    if (!result.success) {
      logSecurityEvent('rate_limit_exceeded', {
        identifier,
        limitType,
        limit: result.limit,
        remaining: result.remaining,
        reset: result.reset,
        isRedis: !!rateLimiter,
        ...context,
      });
    }
    
    return result;
  } catch (error) {
    logError(error as Error, {
      action: 'rate_limit_check',
      identifier,
      limitType,
      ...context,
    });
    
    // On error, allow the request but log the issue
    return {
      success: true,
      limit: RATE_LIMITS[limitType].requests,
      remaining: RATE_LIMITS[limitType].requests - 1,
      reset: Date.now() + 60000,
      blocked: false,
      identifier,
      reason: 'Rate limiter error - request allowed',
    };
  }
}

/**
 * Get rate limit identifier from request
 */
export function getRateLimitIdentifier(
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
 * Middleware wrapper for rate limiting
 */
export function withRateLimit(
  limitType: keyof typeof RATE_LIMITS,
  options: {
    getUserId?: (request: Request) => Promise<string | undefined>;
    skipCondition?: (request: Request) => boolean;
  } = {}
) {
  return async function rateLimitMiddleware(
    request: Request,
    handler: () => Promise<Response>
  ): Promise<Response> {
    // Skip rate limiting if condition is met
    if (options.skipCondition?.(request)) {
      return handler();
    }
    
    try {
      // Get user ID if available
      const userId = options.getUserId ? await options.getUserId(request) : undefined;
      
      // Get rate limit identifier
      const identifier = getRateLimitIdentifier(request, userId);
      
      // Check rate limit
      const result = await checkRateLimit(identifier, limitType, {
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
      logError(error as Error, {
        action: 'rate_limit_middleware',
        endpoint: new URL(request.url).pathname,
        method: request.method,
      });
      
      // On error, proceed with the request
      return handler();
    }
  };
}

/**
 * Progressive penalty system for repeated violations
 */
export async function applyProgressivePenalty(
  identifier: string,
  limitType: keyof typeof RATE_LIMITS,
  violationCount: number
): Promise<void> {
  try {
    if (!redis) return; // Only works with Redis
    
    const penaltyKey = `penalty:${limitType}:${identifier}`;
    const penaltyDuration = Math.min(violationCount * 60 * 1000, 24 * 60 * 60 * 1000); // Max 24 hours
    
    await redis.setex(penaltyKey, Math.floor(penaltyDuration / 1000), 'blocked');
    
    logSecurityEvent('progressive_penalty_applied', {
      identifier,
      limitType,
      violationCount,
      penaltyDuration,
    });
  } catch (error) {
    logError(error as Error, {
      action: 'apply_progressive_penalty',
      identifier,
      limitType,
      violationCount,
    });
  }
}

/**
 * Check if identifier is under progressive penalty
 */
export async function isUnderPenalty(
  identifier: string,
  limitType: keyof typeof RATE_LIMITS
): Promise<boolean> {
  try {
    if (!redis) return false; // Only works with Redis
    
    const penaltyKey = `penalty:${limitType}:${identifier}`;
    const penalty = await redis.get(penaltyKey);
    
    return penalty === 'blocked';
  } catch (error) {
    logError(error as Error, {
      action: 'check_penalty',
      identifier,
      limitType,
    });
    return false;
  }
}

/**
 * Get rate limit statistics
 */
export async function getRateLimitStats(
  identifier: string,
  limitType: keyof typeof RATE_LIMITS
): Promise<{
  currentCount: number;
  limit: number;
  remaining: number;
  resetTime: number;
  isBlocked: boolean;
  penaltyStatus: boolean;
}> {
  try {
    const result = await checkRateLimit(identifier, limitType);
    const penaltyStatus = await isUnderPenalty(identifier, limitType);
    
    return {
      currentCount: result.limit - result.remaining,
      limit: result.limit,
      remaining: result.remaining,
      resetTime: result.reset,
      isBlocked: result.blocked,
      penaltyStatus,
    };
  } catch (error) {
    logError(error as Error, {
      action: 'get_rate_limit_stats',
      identifier,
      limitType,
    });
    
    return {
      currentCount: 0,
      limit: RATE_LIMITS[limitType].requests,
      remaining: RATE_LIMITS[limitType].requests,
      resetTime: Date.now() + 60000,
      isBlocked: false,
      penaltyStatus: false,
    };
  }
}

/**
 * Clear rate limit for identifier (admin function)
 */
export async function clearRateLimit(
  identifier: string,
  limitType: keyof typeof RATE_LIMITS
): Promise<void> {
  try {
    if (redis) {
      const keys = await redis.keys(`ratelimit:${limitType}:*${identifier}*`);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
      
      // Also clear any penalties
      const penaltyKey = `penalty:${limitType}:${identifier}`;
      await redis.del(penaltyKey);
    } else {
      // Clear from memory store
      const key = `${limitType}:${identifier}`;
      memoryStore.delete(key);
    }
    
    logSecurityEvent('rate_limit_cleared', {
      identifier,
      limitType,
      isRedis: !!redis,
    });
  } catch (error) {
    logError(error as Error, {
      action: 'clear_rate_limit',
      identifier,
      limitType,
    });
  }
}

const rateLimiter = {
  checkRateLimit,
  getRateLimitIdentifier,
  withRateLimit,
  applyProgressivePenalty,
  isUnderPenalty,
  getRateLimitStats,
  clearRateLimit,
};

export default rateLimiter;