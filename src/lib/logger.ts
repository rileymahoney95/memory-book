import pino from 'pino';
// Import pino-pretty directly to help bundlers resolve the transport target
import 'pino-pretty';

// Increase max listeners to prevent memory leak warnings in development
if (process.env.NODE_ENV !== 'production') {
  process.stdout.setMaxListeners(50);
  process.stderr.setMaxListeners(50);
}

// Create the base logger configuration
const logger = pino({
  level:
    process.env.LOG_LEVEL ||
    (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),

  // Configure transport for development
  ...(process.env.NODE_ENV !== 'production' && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    },
  }),

  // Production configuration
  ...(process.env.NODE_ENV === 'production' && {
    formatters: {
      level: (label) => {
        return { level: label };
      },
    },
  }),

  // Base fields for all logs
  base: {
    env: process.env.NODE_ENV,
    service: 'memorybook',
  },

  // Serializers to safely log objects and prevent sensitive data exposure
  serializers: {
    req: (req) => ({
      method: req.method,
      url: req.url,
      headers: {
        'user-agent': req.headers?.['user-agent'],
        'content-type': req.headers?.['content-type'],
        // Explicitly exclude authorization headers
      },
    }),
    res: (res) => ({
      statusCode: res.statusCode,
      headers: {
        'content-type': res.headers?.['content-type'],
      },
    }),
    err: pino.stdSerializers.err,
    // Custom serializer for user data (exclude sensitive fields)
    user: (user) => ({
      id: user?.id,
      email: user?.email ? '[REDACTED]' : undefined, // Redact email in production
      role: user?.role,
    }),
    // Custom serializer for memorial data (safe fields only)
    memorial: (memorial) => ({
      id: memorial?.memorialId,
      firstName: memorial?.firstName,
      lastName: memorial?.lastName,
      ownerUserId: memorial?.ownerUserId,
      visibility: memorial?.visibility,
      status: memorial?.status,
    }),
  },
});

// Helper function to create child loggers with context
export const createLogger = (context: Record<string, unknown>) => {
  return logger.child(context);
};

// Specific loggers for different modules
export const authLogger = createLogger({ module: 'auth' });
export const memorialLogger = createLogger({ module: 'memorial' });
export const mediaLogger = createLogger({ module: 'media' });
export const dbLogger = createLogger({ module: 'database' });
export const apiLogger = createLogger({ module: 'api' });

// Helper functions for common logging patterns
export const logApiRequest = (method: string, url: string, userId?: string) => {
  apiLogger.info(
    {
      action: 'api_request',
      method,
      url,
      userId: userId || 'anonymous',
    },
    `${method} ${url}`
  );
};

export const logApiResponse = (
  method: string,
  url: string,
  statusCode: number,
  duration: number,
  userId?: string
) => {
  const level =
    statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
  apiLogger[level](
    {
      action: 'api_response',
      method,
      url,
      statusCode,
      duration,
      userId: userId || 'anonymous',
    },
    `${method} ${url} ${statusCode} ${duration}ms`
  );
};

export const logError = (error: Error, context?: Record<string, unknown>) => {
  logger.error(
    {
      err: error,
      ...context,
    },
    error.message
  );
};

export const logSecurityEvent = (
  event: string,
  details: Record<string, unknown>
) => {
  logger.warn(
    {
      action: 'security_event',
      event,
      ...details,
      timestamp: new Date().toISOString(),
    },
    `Security event: ${event}`
  );
  
  // Feed into anomaly detection system
  // Import is done dynamically to avoid circular dependency
  import('./security/anomaly-detection').then(({ trackSecurityEvent }) => {
    const identifier = (details.userId || details.ip || details.identifier || 'unknown') as string;
    trackSecurityEvent(event, identifier, details);
  }).catch(err => {
    logger.error({ err }, 'Failed to track security event for anomaly detection');
  });
};

export default logger;
