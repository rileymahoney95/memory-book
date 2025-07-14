// Lightweight logging solution for Next.js Edge Runtime
// Edge Runtime doesn't support all Node.js APIs including pino

interface LogLevel {
  DEBUG: 0;
  INFO: 1;
  WARN: 2;
  ERROR: 3;
}

const LOG_LEVELS: LogLevel = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
};

const CURRENT_LOG_LEVEL = process.env.NODE_ENV === 'production' 
  ? LOG_LEVELS.INFO 
  : LOG_LEVELS.DEBUG;

interface LogEntry {
  timestamp: string;
  level: string;
  module?: string;
  action?: string;
  message: string;
  data?: Record<string, unknown>;
}

/**
 * Edge-compatible logger for middleware
 */
class EdgeLogger {
  private module?: string;

  constructor(context?: { module?: string }) {
    this.module = context?.module;
  }

  private log(level: keyof LogLevel, message: string, data?: Record<string, unknown>): void {
    if (LOG_LEVELS[level] < CURRENT_LOG_LEVEL) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: level.toLowerCase(),
      module: this.module,
      message,
      data,
    };

    // Use console methods for edge runtime compatibility
    const logData = this.formatLogEntry(entry);
    
    switch (level) {
      case 'ERROR':
        console.error(logData);
        break;
      case 'WARN':
        console.warn(logData);
        break;
      case 'INFO':
        console.info(logData);
        break;
      case 'DEBUG':
      default:
        console.log(logData);
        break;
    }
  }

  private formatLogEntry(entry: LogEntry): string {
    const baseData = {
      timestamp: entry.timestamp,
      level: entry.level,
      module: entry.module,
      message: entry.message,
    };

    const fullData = entry.data ? { ...baseData, ...entry.data } : baseData;
    
    if (process.env.NODE_ENV === 'production') {
      return JSON.stringify(fullData);
    } else {
      return `[${entry.timestamp}] ${entry.level.toUpperCase()} ${entry.module ? `[${entry.module}]` : ''} ${entry.message} ${
        entry.data ? JSON.stringify(entry.data, null, 2) : ''
      }`;
    }
  }

  debug(data: Record<string, unknown> | string, message?: string): void {
    if (typeof data === 'string') {
      this.log('DEBUG', data);
    } else {
      this.log('DEBUG', message || 'Debug log', data);
    }
  }

  info(data: Record<string, unknown> | string, message?: string): void {
    if (typeof data === 'string') {
      this.log('INFO', data);
    } else {
      this.log('INFO', message || 'Info log', data);
    }
  }

  warn(data: Record<string, unknown> | string, message?: string): void {
    if (typeof data === 'string') {
      this.log('WARN', data);
    } else {
      this.log('WARN', message || 'Warning log', data);
    }
  }

  error(data: Record<string, unknown> | string, message?: string): void {
    if (typeof data === 'string') {
      this.log('ERROR', data);
    } else {
      this.log('ERROR', message || 'Error log', data);
    }
  }

  child(context: Record<string, unknown>): EdgeLogger {
    const childModule = (context.module as string) || this.module;
    return new EdgeLogger({ module: childModule });
  }
}

// Create logger instances for different modules
export const createEdgeLogger = (context?: { module?: string }) => {
  return new EdgeLogger(context);
};

// Specific loggers for security modules
export const edgeSecurityLogger = createEdgeLogger({ module: 'security' });
export const edgeRateLimitLogger = createEdgeLogger({ module: 'rate-limit' });
export const edgeMiddlewareLogger = createEdgeLogger({ module: 'middleware' });

// Security event logging compatible with edge runtime
export const logEdgeSecurityEvent = (
  event: string,
  details: Record<string, unknown>
) => {
  edgeSecurityLogger.warn({
    action: 'security_event',
    event,
    ...details,
    timestamp: new Date().toISOString(),
  }, `Security event: ${event}`);
};

// Error logging compatible with edge runtime
export const logEdgeError = (error: Error | string, context?: Record<string, unknown>) => {
  const errorData = {
    error: typeof error === 'string' ? error : error.message,
    stack: typeof error === 'object' && error.stack ? error.stack : undefined,
    ...context,
  };
  
  edgeSecurityLogger.error(errorData, 'Error occurred');
};

export default EdgeLogger;