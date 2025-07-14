import DOMPurify from 'isomorphic-dompurify';
import { logSecurityEvent } from '@/lib/logger';

// Enhanced sanitization configuration
const SANITIZATION_CONFIG = {
  // Basic text sanitization - removes all HTML tags
  text: {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    RETURN_DOM: false,
    RETURN_DOM_FRAGMENT: false,
    RETURN_DOM_IMPORT: false,
    SANITIZE_DOM: true,
    WHOLE_DOCUMENT: false,
    FORCE_BODY: false,
    SAFE_FOR_TEMPLATES: true,
  },

  // Rich text sanitization - allows safe HTML tags for formatting
  richText: {
    ALLOWED_TAGS: ['b', 'i', 'u', 'strong', 'em', 'p', 'br', 'ul', 'ol', 'li'],
    ALLOWED_ATTR: [],
    RETURN_DOM: false,
    RETURN_DOM_FRAGMENT: false,
    RETURN_DOM_IMPORT: false,
    SANITIZE_DOM: true,
    WHOLE_DOCUMENT: false,
    FORCE_BODY: false,
    SAFE_FOR_TEMPLATES: true,
  },

  // Strict sanitization - for security-critical fields
  strict: {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    RETURN_DOM: false,
    RETURN_DOM_FRAGMENT: false,
    RETURN_DOM_IMPORT: false,
    SANITIZE_DOM: true,
    WHOLE_DOCUMENT: false,
    FORCE_BODY: false,
    SAFE_FOR_TEMPLATES: true,
    FORBID_CONTENTS: ['script', 'style', 'iframe', 'object', 'embed', 'applet'],
  },
};

// Additional security patterns to check
const SECURITY_PATTERNS = {
  // SQL injection patterns
  sqlInjection: [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|UNION|SCRIPT)\b)/i,
    /(--|\b(OR|AND)\b.*?=.*?=)/i,
    /(\b(WAITFOR|DELAY|SLEEP|BENCHMARK)\b)/i,
    /('(''|[^'])*')/i,
  ],

  // XSS patterns
  xss: [
    /<script[^>]*>.*?<\/script>/gi,
    /<iframe[^>]*>.*?<\/iframe>/gi,
    /<object[^>]*>.*?<\/object>/gi,
    /<embed[^>]*>.*?<\/embed>/gi,
    /<applet[^>]*>.*?<\/applet>/gi,
    /javascript:/gi,
    /vbscript:/gi,
    /on\w+\s*=/gi,
    /expression\s*\(/gi,
    /url\s*\(/gi,
    /import\s*\(/gi,
  ],

  // Path traversal patterns
  pathTraversal: [/\.\./gi, /\.\.\//gi, /\.\.%2F/gi, /\.\.%5C/gi, /\.\.\\/gi],

  // Command injection patterns
  commandInjection: [
    /(\||;|&|`|\$\(|\${)/gi,
    /(\bnc\b|\bnetcat\b|\btelnet\b|\bssh\b|\bftp\b)/gi,
    /(\bwget\b|\bcurl\b|\bping\b|\bnslookup\b)/gi,
  ],
};

/**
 * Enhanced sanitization result interface
 */
export interface SanitizationResult {
  sanitized: string;
  isModified: boolean;
  threats: string[];
  originalLength: number;
  sanitizedLength: number;
}

/**
 * Check for security threats in input
 */
function detectSecurityThreats(input: string): string[] {
  const threats: string[] = [];

  // Check for SQL injection
  if (SECURITY_PATTERNS.sqlInjection.some((pattern) => pattern.test(input))) {
    threats.push('SQL_INJECTION');
  }

  // Check for XSS
  if (SECURITY_PATTERNS.xss.some((pattern) => pattern.test(input))) {
    threats.push('XSS');
  }

  // Check for path traversal
  if (SECURITY_PATTERNS.pathTraversal.some((pattern) => pattern.test(input))) {
    threats.push('PATH_TRAVERSAL');
  }

  // Check for command injection
  if (
    SECURITY_PATTERNS.commandInjection.some((pattern) => pattern.test(input))
  ) {
    threats.push('COMMAND_INJECTION');
  }

  return threats;
}

/**
 * Enhanced text sanitization with DOMPurify
 */
export function sanitizeText(
  input: string,
  options: {
    maxLength?: number;
    preserveWhitespace?: boolean;
    allowRichText?: boolean;
    strict?: boolean;
    logThreats?: boolean;
  } = {}
): SanitizationResult {
  const {
    maxLength = 10000,
    preserveWhitespace = false,
    allowRichText = false,
    strict = false,
    logThreats = true,
  } = options;

  const originalLength = input.length;
  let sanitized = input;

  // Detect security threats before sanitization
  const threats = detectSecurityThreats(input);

  // Log security threats if found
  if (threats.length > 0 && logThreats) {
    logSecurityEvent('input_security_threat_detected', {
      threats,
      inputLength: originalLength,
      preview: input.substring(0, 100),
    });
  }

  // Choose sanitization config based on options
  let config: unknown = SANITIZATION_CONFIG.text;
  if (strict) {
    config = SANITIZATION_CONFIG.strict;
  } else if (allowRichText) {
    config = SANITIZATION_CONFIG.richText;
  }

  // Apply DOMPurify sanitization
  sanitized = String(
    DOMPurify.sanitize(sanitized, config as typeof SANITIZATION_CONFIG.text)
  );

  // Additional cleaning based on options
  if (!preserveWhitespace) {
    sanitized = sanitized
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .trim();
  }

  // Apply length limit
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Additional cleanup for specific character sequences
  sanitized = sanitized
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '') // Remove control characters
    .replace(/[\u2000-\u200F\u2028-\u202F\u205F-\u206F]/g, ' ') // Replace Unicode spaces
    .replace(/[\uFEFF]/g, ''); // Remove BOM

  const sanitizedLength = sanitized.length;
  const isModified = sanitized !== input;

  return {
    sanitized,
    isModified,
    threats,
    originalLength,
    sanitizedLength,
  };
}

/**
 * Sanitize captions and short text fields
 */
export function sanitizeCaption(input: string): string {
  const result = sanitizeText(input, {
    maxLength: 500,
    preserveWhitespace: false,
    allowRichText: false,
    strict: true,
    logThreats: true,
  });

  return result.sanitized;
}

/**
 * Sanitize long text content (for text memories)
 */
export function sanitizeTextContent(input: string): string {
  const result = sanitizeText(input, {
    maxLength: 50000,
    preserveWhitespace: true,
    allowRichText: false,
    strict: false,
    logThreats: true,
  });

  return result.sanitized;
}

/**
 * Sanitize user names and personal information
 */
export function sanitizeName(input: string): string {
  const result = sanitizeText(input, {
    maxLength: 50,
    preserveWhitespace: false,
    allowRichText: false,
    strict: true,
    logThreats: true,
  });

  // Additional name-specific cleaning
  const cleaned = result.sanitized
    .replace(/[^a-zA-Z\s\-'\.\"àáâãäåçèéêëìíîïðñòóôõöøùúûüýÿ]/g, '') // Allow only letters, spaces, and common name characters
    .replace(/\s+/g, ' ') // Normalize spaces
    .trim();

  return cleaned;
}

/**
 * Sanitize email addresses
 */
export function sanitizeEmail(input: string): string {
  const result = sanitizeText(input, {
    maxLength: 254,
    preserveWhitespace: false,
    allowRichText: false,
    strict: true,
    logThreats: true,
  });

  // Additional email-specific cleaning
  const cleaned = result.sanitized
    .toLowerCase()
    .replace(/[^\w\-\.@]/g, '') // Allow only word characters, hyphens, dots, and @
    .trim();

  return cleaned;
}

/**
 * Sanitize phone numbers
 */
export function sanitizePhone(input: string): string {
  const result = sanitizeText(input, {
    maxLength: 20,
    preserveWhitespace: false,
    allowRichText: false,
    strict: true,
    logThreats: true,
  });

  // Additional phone-specific cleaning
  const cleaned = result.sanitized
    .replace(/[^\d\s\-\+\(\)\.]/g, '') // Allow only numbers and common phone chars
    .trim();

  return cleaned;
}

/**
 * Sanitize URLs and links
 */
export function sanitizeUrl(input: string): string {
  const result = sanitizeText(input, {
    maxLength: 2000,
    preserveWhitespace: false,
    allowRichText: false,
    strict: true,
    logThreats: true,
  });

  // Check for allowed protocols
  const allowedProtocols = ['http:', 'https:', 'mailto:', 'tel:'];
  const cleaned = result.sanitized.trim();

  if (cleaned.includes('://')) {
    const protocol = cleaned.split('://')[0] + ':';
    if (!allowedProtocols.includes(protocol)) {
      logSecurityEvent('url_protocol_blocked', {
        protocol,
        url: cleaned.substring(0, 100),
      });
      return '';
    }
  }

  return cleaned;
}

/**
 * Sanitize file names
 */
export function sanitizeFilename(input: string): string {
  const result = sanitizeText(input, {
    maxLength: 255,
    preserveWhitespace: false,
    allowRichText: false,
    strict: true,
    logThreats: true,
  });

  // Additional filename-specific cleaning
  const cleaned = result.sanitized
    .replace(/[<>:\"|\?\*\\\/]/g, '') // Remove filesystem unsafe characters
    .replace(/^\.+/, '') // Remove leading dots
    .replace(/\s+/g, '_') // Replace spaces with underscores
    .trim();

  return cleaned;
}

/**
 * Sanitize JSON data recursively
 */
export function sanitizeJsonData(
  data: unknown,
  options: {
    maxDepth?: number;
    currentDepth?: number;
    sanitizeStrings?: boolean;
    logThreats?: boolean;
  } = {}
): unknown {
  const {
    maxDepth = 10,
    currentDepth = 0,
    sanitizeStrings = true,
    logThreats = true,
  } = options;

  // Prevent infinite recursion
  if (currentDepth >= maxDepth) {
    return null;
  }

  if (typeof data === 'string') {
    if (sanitizeStrings) {
      const result = sanitizeText(data, { logThreats });
      return result.sanitized;
    }
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) =>
      sanitizeJsonData(item, {
        maxDepth,
        currentDepth: currentDepth + 1,
        sanitizeStrings,
        logThreats,
      })
    );
  }

  if (typeof data === 'object' && data !== null) {
    const sanitized: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(data)) {
      const sanitizedKey = sanitizeStrings
        ? sanitizeText(key, { logThreats }).sanitized
        : key;
      sanitized[sanitizedKey] = sanitizeJsonData(value, {
        maxDepth,
        currentDepth: currentDepth + 1,
        sanitizeStrings,
        logThreats,
      });
    }

    return sanitized;
  }

  return data;
}

/**
 * Batch sanitization for multiple inputs
 */
export function sanitizeBatch(
  inputs: Record<string, string>,
  sanitizers: Record<string, (input: string) => string>
): Record<string, string> {
  const sanitized: Record<string, string> = {};

  for (const [key, value] of Object.entries(inputs)) {
    const sanitizer = sanitizers[key];
    if (sanitizer) {
      sanitized[key] = sanitizer(value);
    } else {
      sanitized[key] = sanitizeText(value).sanitized;
    }
  }

  return sanitized;
}

/**
 * Validation helper to check if input is safe
 */
export function validateInputSafety(input: string): {
  isSafe: boolean;
  threats: string[];
  recommendation: string;
} {
  const threats = detectSecurityThreats(input);
  const isSafe = threats.length === 0;

  let recommendation = '';
  if (!isSafe) {
    if (threats.includes('SQL_INJECTION')) {
      recommendation =
        'Input contains SQL injection patterns. Use parameterized queries.';
    } else if (threats.includes('XSS')) {
      recommendation = 'Input contains XSS patterns. Apply HTML sanitization.';
    } else if (threats.includes('PATH_TRAVERSAL')) {
      recommendation =
        'Input contains path traversal patterns. Validate file paths.';
    } else if (threats.includes('COMMAND_INJECTION')) {
      recommendation =
        'Input contains command injection patterns. Avoid system commands.';
    }
  }

  return {
    isSafe,
    threats,
    recommendation,
  };
}

// Export all sanitization functions
export const sanitizers = {
  text: sanitizeText,
  caption: sanitizeCaption,
  textContent: sanitizeTextContent,
  name: sanitizeName,
  email: sanitizeEmail,
  phone: sanitizePhone,
  url: sanitizeUrl,
  filename: sanitizeFilename,
  json: sanitizeJsonData,
  batch: sanitizeBatch,
};

export default sanitizers;
