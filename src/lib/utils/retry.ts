// Retry utility with exponential backoff for API calls

export interface RetryOptions {
  maxAttempts?: number;
  baseDelay?: number;
  maxDelay?: number;
  exponentialBase?: number;
  shouldRetry?: (error: Error) => boolean;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  attempts: number;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  exponentialBase: 2,
  shouldRetry: (error: Error) => {
    // Retry on network errors, server errors (5xx), but not client errors (4xx)
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      return true;
    }
    
    // Check for specific HTTP status codes if available
    if ('status' in error) {
      const status = (error as { status?: number }).status;
      return status !== undefined && (status >= 500 || status === 408 || status === 429); // Server errors, timeout, rate limit
    }
    
    return false;
  },
};

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<RetryResult<T>> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error | undefined;
  
  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      const result = await fn();
      return {
        success: true,
        data: result,
        attempts: attempt,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry on the last attempt or if error shouldn't be retried
      if (attempt === opts.maxAttempts || !opts.shouldRetry(lastError)) {
        break;
      }
      
      // Calculate delay with exponential backoff
      const delay = Math.min(
        opts.baseDelay * Math.pow(opts.exponentialBase, attempt - 1),
        opts.maxDelay
      );
      
      // Add jitter to prevent thundering herd
      const jitteredDelay = delay + Math.random() * 1000;
      
      await new Promise(resolve => setTimeout(resolve, jitteredDelay));
    }
  }
  
  return {
    success: false,
    error: lastError,
    attempts: opts.maxAttempts,
  };
}

// Specific retry function for media operations
export async function retryMediaOperation<T>(
  operation: () => Promise<T>,
  operationType: 'update' | 'delete' | 'upload' = 'update'
): Promise<T> {
  const result = await retryWithBackoff(operation, {
    maxAttempts: operationType === 'upload' ? 2 : 3, // Fewer retries for uploads
    baseDelay: 1000,
    shouldRetry: (error) => {
      // More conservative retry for media operations
      return error.message.includes('Failed to fetch') || 
             error.message.includes('NetworkError') ||
             error.message.includes('Server Error');
    },
  });
  
  if (!result.success) {
    throw result.error;
  }
  
  return result.data!;
}

// Enhanced error classification
export interface ErrorContext {
  type: 'network' | 'validation' | 'permission' | 'server' | 'unknown';
  message: string;
  userMessage: string;
  canRetry: boolean;
  suggestedAction?: string;
}

export function classifyError(error: Error, context?: string): ErrorContext {
  const message = error.message.toLowerCase();
  
  // Network errors
  if (message.includes('failed to fetch') || 
      message.includes('networkerror') || 
      message.includes('connection')) {
    return {
      type: 'network',
      message: error.message,
      userMessage: 'Unable to connect to the server. Please check your internet connection.',
      canRetry: true,
      suggestedAction: 'Check your internet connection and try again.',
    };
  }
  
  // Permission errors
  if (message.includes('forbidden') || 
      message.includes('unauthorized') || 
      message.includes('permission')) {
    return {
      type: 'permission',
      message: error.message,
      userMessage: 'You don\'t have permission to perform this action.',
      canRetry: false,
      suggestedAction: 'Contact the memorial owner if you believe this is an error.',
    };
  }
  
  // Validation errors
  if (message.includes('validation') || 
      message.includes('invalid') || 
      message.includes('required')) {
    return {
      type: 'validation',
      message: error.message,
      userMessage: 'Please check your input and try again.',
      canRetry: false,
      suggestedAction: 'Review the form for any errors or missing required fields.',
    };
  }
  
  // Server errors
  if (message.includes('server error') || 
      message.includes('internal error') || 
      message.includes('500')) {
    return {
      type: 'server',
      message: error.message,
      userMessage: 'Server error occurred. Our team has been notified.',
      canRetry: true,
      suggestedAction: 'Please try again in a few moments.',
    };
  }
  
  // Default case
  return {
    type: 'unknown',
    message: error.message,
    userMessage: context 
      ? `Failed to ${context}. Please try again.`
      : 'An unexpected error occurred. Please try again.',
    canRetry: true,
    suggestedAction: 'If the problem persists, please contact support.',
  };
}