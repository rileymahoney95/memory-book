import { NextRequest, NextResponse } from 'next/server';
import { 
  withEdgeRateLimit, 
  // getEdgeRateLimitIdentifier,
  getEdgeRateLimitType 
} from '@/lib/security/edge-rate-limiter';
import { logEdgeSecurityEvent, logEdgeError } from '@/lib/security/edge-logger';

// Security configuration
const SECURITY_CONFIG = {
  // Content Security Policy
  csp: {
    development: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' https://js.stripe.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; media-src 'self' blob: data:; connect-src 'self' https: https://api.stripe.com; frame-src 'self' https: https://checkout.stripe.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';",
    production: "default-src 'self'; script-src 'self' https://js.stripe.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; media-src 'self' blob: data:; connect-src 'self' https: https://api.stripe.com; frame-src 'self' https: https://checkout.stripe.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';"
  },
  
  // Allowed origins for CORS
  allowedOrigins: [
    'http://localhost:3000',
    'https://memorybook.vercel.app',
    process.env.NEXT_PUBLIC_APP_URL,
    // Add CloudFront domain if using AWS CloudFront
    process.env.CLOUDFRONT_DOMAIN_URL,
  ].filter(Boolean),
  
  // Request size limits (in bytes)
  maxRequestSize: {
    default: 1024 * 1024, // 1MB
    upload: 50 * 1024 * 1024, // 50MB for file uploads
    api: 10 * 1024, // 10KB for API requests
  },
  
  // Request timeouts (in milliseconds)
  requestTimeout: 30000, // 30 seconds
};

/**
 * Apply security headers to response
 */
function applySecurityHeaders(response: NextResponse, request: NextRequest): NextResponse {
  const isProduction = process.env.NODE_ENV === 'production';
  const origin = request.headers.get('origin');
  
  // Content Security Policy
  const csp = isProduction ? SECURITY_CONFIG.csp.production : SECURITY_CONFIG.csp.development;
  response.headers.set('Content-Security-Policy', csp);
  
  // HTTP Strict Transport Security (HSTS)
  if (isProduction) {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  // X-Frame-Options
  response.headers.set('X-Frame-Options', 'DENY');
  
  // X-Content-Type-Options
  response.headers.set('X-Content-Type-Options', 'nosniff');
  
  // X-XSS-Protection
  response.headers.set('X-XSS-Protection', '1; mode=block');
  
  // Referrer Policy
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Permissions Policy
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  
  // X-DNS-Prefetch-Control
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  
  // Cross-Origin-Embedder-Policy - use unsafe-none for CloudFront compatibility
  // In production, you may want to use 'credentialless' instead for better security
  response.headers.set('Cross-Origin-Embedder-Policy', 'unsafe-none');
  
  // Cross-Origin-Opener-Policy
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  
  // Cross-Origin-Resource-Policy - allow cross-origin for media resources
  if (request.nextUrl.pathname.startsWith('/api/media/') || 
      request.nextUrl.pathname.includes('/_next/') ||
      request.nextUrl.pathname.includes('/static/')) {
    response.headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  } else {
    response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  }
  
  // CORS headers for API routes
  if (request.nextUrl.pathname.startsWith('/api/')) {
    const isAllowedOrigin = origin && SECURITY_CONFIG.allowedOrigins.includes(origin);
    
    if (isAllowedOrigin) {
      response.headers.set('Access-Control-Allow-Origin', origin);
    } else if (!isProduction) {
      // Allow all origins in development
      response.headers.set('Access-Control-Allow-Origin', '*');
    }
    
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    response.headers.set('Access-Control-Max-Age', '86400');
  }
  
  // Cache control for security-sensitive routes
  if (request.nextUrl.pathname.startsWith('/api/auth/') || 
      request.nextUrl.pathname.includes('/login') ||
      request.nextUrl.pathname.includes('/admin/')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
  }
  
  return response;
}

/**
 * Validate request size
 */
function validateRequestSize(request: NextRequest): boolean {
  const contentLength = request.headers.get('content-length');
  
  if (!contentLength) return true; // No content length header
  
  const size = parseInt(contentLength, 10);
  const pathname = request.nextUrl.pathname;
  
  // Determine size limit based on endpoint
  let maxSize = SECURITY_CONFIG.maxRequestSize.default;
  
  if (pathname.includes('/upload') || pathname.includes('/media')) {
    maxSize = SECURITY_CONFIG.maxRequestSize.upload;
  } else if (pathname.startsWith('/api/')) {
    maxSize = SECURITY_CONFIG.maxRequestSize.api;
  }
  
  return size <= maxSize;
}

/**
 * Check for suspicious request patterns
 */
function detectSuspiciousActivity(request: NextRequest): boolean {
  const userAgent = request.headers.get('user-agent') || '';
  const pathname = request.nextUrl.pathname;
  const searchParams = request.nextUrl.searchParams;
  
  // Check for bot patterns
  const suspiciousBots = [
    'sqlmap', 'nikto', 'nmap', 'masscan', 'zap', 'w3af', 'burp',
    'gobuster', 'dirb', 'dirbuster', 'wfuzz', 'hydra'
  ];
  
  if (suspiciousBots.some(bot => userAgent.toLowerCase().includes(bot))) {
    return true;
  }
  
  // Check for suspicious paths
  const suspiciousPaths = [
    '/.env', '/admin', '/wp-admin', '/phpmyadmin', '/config',
    '/backup', '/database', '/db', '/.git', '/.svn', '/test',
    '/debug', '/console', '/management', '/actuator'
  ];
  
  if (suspiciousPaths.some(path => pathname.includes(path))) {
    return true;
  }
  
  // Check for SQL injection patterns in query parameters
  const sqlPatterns = [
    'union', 'select', 'insert', 'update', 'delete', 'drop',
    'create', 'alter', 'exec', 'execute', 'script', 'onload',
    'onerror', 'javascript:', 'vbscript:', '<script'
  ];
  
  const queryString = searchParams.toString().toLowerCase();
  if (sqlPatterns.some(pattern => queryString.includes(pattern))) {
    return true;
  }
  
  // Check for excessive query parameters
  if (searchParams.toString().length > 2000) {
    return true;
  }
  
  return false;
}


/**
 * Handle preflight OPTIONS requests
 */
function handleOptionsRequest(request: NextRequest): NextResponse {
  const origin = request.headers.get('origin');
  const isAllowedOrigin = origin && SECURITY_CONFIG.allowedOrigins.includes(origin);
  
  const response = new NextResponse(null, { status: 200 });
  
  if (isAllowedOrigin) {
    response.headers.set('Access-Control-Allow-Origin', origin);
  } else if (process.env.NODE_ENV !== 'production') {
    response.headers.set('Access-Control-Allow-Origin', '*');
  }
  
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  response.headers.set('Access-Control-Allow-Credentials', 'true');
  response.headers.set('Access-Control-Max-Age', '86400');
  
  return response;
}

/**
 * Main middleware function
 */
export async function middleware(request: NextRequest) {
  const startTime = Date.now();
  const pathname = request.nextUrl.pathname;
  
  try {
    // Handle OPTIONS requests
    if (request.method === 'OPTIONS') {
      const response = handleOptionsRequest(request);
      return applySecurityHeaders(response, request);
    }
    
    // Validate request size
    if (!validateRequestSize(request)) {
      logEdgeSecurityEvent('request_size_exceeded', {
        pathname,
        method: request.method,
        contentLength: request.headers.get('content-length'),
        userAgent: request.headers.get('user-agent'),
        ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
      });
      
      return new NextResponse(
        JSON.stringify({
          error: 'Request entity too large',
          message: 'Request size exceeds maximum allowed limit',
        }),
        {
          status: 413,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
    
    // Detect suspicious activity
    if (detectSuspiciousActivity(request)) {
      logEdgeSecurityEvent('suspicious_activity_detected', {
        pathname,
        method: request.method,
        userAgent: request.headers.get('user-agent'),
        ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
        queryParams: request.nextUrl.searchParams.toString(),
      });
      
      return new NextResponse(
        JSON.stringify({
          error: 'Suspicious activity detected',
          message: 'Request blocked for security reasons',
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
    
    // Apply rate limiting to API routes
    if (pathname.startsWith('/api/')) {
      const rateLimitType = getEdgeRateLimitType(pathname);
      
      return await withEdgeRateLimit(rateLimitType, {
        skipCondition: (req) => {
          // Skip rate limiting for health checks
          return req.url.includes('/health') || req.url.includes('/status');
        },
      })(request, async () => {
        const response = NextResponse.next();
        return applySecurityHeaders(response, request);
      });
    }
    
    // Continue with the request
    const response = NextResponse.next();
    return applySecurityHeaders(response, request);
    
  } catch (error) {
    logEdgeError(error as Error, {
      action: 'middleware_error',
      pathname,
      method: request.method,
      duration: Date.now() - startTime,
    });
    
    // On error, apply security headers and continue
    const response = NextResponse.next();
    return applySecurityHeaders(response, request);
  }
}

// Configure middleware to run on specific paths
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};