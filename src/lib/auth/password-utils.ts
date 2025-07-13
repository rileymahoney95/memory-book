// NOTE: We avoid importing the *scrypt* function from Node "crypto" at module scope because
// this file is shared by server-side code (API routes) *and* client bundles (login form).
// Importing `scrypt` causes a browser runtime failure, so we only load it dynamically
// on the server inside `getScryptAsync()`. We *can* safely import `randomBytes` and
// `timingSafeEqual` since they are never executed in the browser bundle.

import { randomBytes, timingSafeEqual } from 'crypto';
// Helper to lazily obtain a promisified version of `crypto.scrypt` on the server.
// We memoise after first access so repeated calls are cheap.
type ScryptAsyncFn = (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number
) => Promise<Buffer>;
let memoisedScryptAsync: ScryptAsyncFn | null = null;

async function getScryptAsync(): Promise<ScryptAsyncFn> {
  if (typeof window !== 'undefined') {
    throw new Error(
      'getScryptAsync() called in the browser – this should only happen server-side'
    );
  }

  if (memoisedScryptAsync) return memoisedScryptAsync;

  // Dynamic import ensures code only loads on the server runtime.
  const crypto = await import('crypto');
  const util = await import('util');

  // `util.promisify` returns (...args) => Promise
  memoisedScryptAsync = util.promisify(
    crypto.scrypt as unknown as (...args: unknown[]) => unknown
  ) as ScryptAsyncFn;
  return memoisedScryptAsync;
}
// -----------------------------------------
// Password security configuration
export const PASSWORD_REQUIREMENTS = {
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: false, // Keep user-friendly for grief context
  scryptKeyLength: 64, // Key length for scrypt
  scryptOptions: { N: 16384, r: 8, p: 1 }, // scrypt parameters for security
};

// Account security limits
export const SECURITY_LIMITS = {
  maxLoginAttempts: 5,
  lockoutDuration: 15 * 60 * 1000, // 15 minutes
  verificationResendLimit: 3,
  verificationResendCooldown: 10 * 60 * 1000, // 10 minutes
  tokenExpiration: 24 * 60 * 60 * 1000, // 24 hours
  passwordResetExpiration: 60 * 60 * 1000, // 1 hour
};

// Password validation result interface
export interface PasswordValidationResult {
  isValid: boolean;
  score: number; // 0-100
  errors: string[];
  suggestions: string[];
}

// Account security check result
export interface AccountSecurityResult {
  isLocked: boolean;
  remainingAttempts?: number;
  lockoutExpiresAt?: Date;
  canResendVerification: boolean;
  verificationCooldownExpiresAt?: Date;
}

/**
 * Hash a password using Node.js scrypt with secure parameters
 */
export async function hashPassword(password: string): Promise<string> {
  if (!password || password.length === 0) {
    throw new Error('Password cannot be empty');
  }

  if (password.length > PASSWORD_REQUIREMENTS.maxLength) {
    throw new Error(
      `Password cannot exceed ${PASSWORD_REQUIREMENTS.maxLength} characters`
    );
  }

  try {
    // Generate a random salt
    const salt = randomBytes(16);

    // Hash the password with scrypt
    const scryptAsync = await getScryptAsync();
    const derivedKey = (await scryptAsync(
      password,
      salt,
      PASSWORD_REQUIREMENTS.scryptKeyLength
    )) as Buffer;

    // Combine salt and derived key for storage
    const combined = Buffer.concat([salt, derivedKey]);
    return combined.toString('hex');
  } catch (error) {
    console.error('[password-utils] hashPassword failed:', error);
    throw new Error('Failed to hash password');
  }
}

/**
 * Verify a password against its hash
 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  if (!password || !hash) {
    return false;
  }

  try {
    // Parse the stored hash
    const combined = Buffer.from(hash, 'hex');

    // Extract salt (first 16 bytes) and stored key (remaining bytes)
    const salt = combined.subarray(0, 16);
    const storedKey = combined.subarray(16);

    // Hash the provided password with the same salt
    const scryptAsync = await getScryptAsync();
    const derivedKey = (await scryptAsync(
      password,
      salt,
      PASSWORD_REQUIREMENTS.scryptKeyLength
    )) as Buffer;

    // Compare using timing-safe comparison
    return timingSafeEqual(storedKey, derivedKey);
  } catch (error) {
    console.error('[password-utils] verifyPassword failed:', error);
    return false;
  }
}

/**
 * Validate password strength and requirements
 */
export function validatePasswordStrength(
  password: string
): PasswordValidationResult {
  const errors: string[] = [];
  const suggestions: string[] = [];
  let score = 0;

  // Check minimum length
  if (password.length < PASSWORD_REQUIREMENTS.minLength) {
    errors.push(
      `Password must be at least ${PASSWORD_REQUIREMENTS.minLength} characters long`
    );
  } else {
    score += 20;
  }

  // Check maximum length
  if (password.length > PASSWORD_REQUIREMENTS.maxLength) {
    errors.push(
      `Password cannot exceed ${PASSWORD_REQUIREMENTS.maxLength} characters`
    );
    return { isValid: false, score: 0, errors, suggestions };
  }

  // Check for uppercase letters
  if (PASSWORD_REQUIREMENTS.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
    suggestions.push('Add an uppercase letter (A-Z)');
  } else if (/[A-Z]/.test(password)) {
    score += 20;
  }

  // Check for lowercase letters
  if (PASSWORD_REQUIREMENTS.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
    suggestions.push('Add a lowercase letter (a-z)');
  } else if (/[a-z]/.test(password)) {
    score += 20;
  }

  // Check for numbers
  if (PASSWORD_REQUIREMENTS.requireNumbers && !/\d/.test(password)) {
    errors.push('Password must contain at least one number');
    suggestions.push('Add a number (0-9)');
  } else if (/\d/.test(password)) {
    score += 20;
  }

  // Check for special characters (optional but recommended)
  if (
    PASSWORD_REQUIREMENTS.requireSpecialChars &&
    !/[!@#$%^&*(),.?":{}|<>]/.test(password)
  ) {
    errors.push('Password must contain at least one special character');
    suggestions.push('Add a special character (!@#$%^&*)');
  } else if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    score += 20;
  }

  // Additional scoring for length
  if (password.length >= 12) score += 10;
  if (password.length >= 16) score += 10;

  // Check for common patterns (reduce score)
  if (/(.)\1{2,}/.test(password)) {
    score -= 10;
    suggestions.push('Avoid repeating characters');
  }

  if (/123|abc|qwe|password|letmein/i.test(password)) {
    score -= 20;
    suggestions.push('Avoid common words and sequences');
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const isValid = errors.length === 0 && score >= 60;

  return {
    isValid,
    score,
    errors,
    suggestions: isValid ? [] : suggestions,
  };
}

/**
 * Generate a cryptographically secure random token
 */
export function generateSecureToken(length: number = 32): string {
  return randomBytes(length).toString('hex');
}

/**
 * Generate email verification token with expiration
 */
export function generateEmailVerificationToken(): {
  token: string;
  expiresAt: string;
} {
  const token = generateSecureToken();
  const expiresAt = new Date(
    Date.now() + SECURITY_LIMITS.tokenExpiration
  ).toISOString();

  return { token, expiresAt };
}

/**
 * Generate password reset token with shorter expiration
 */
export function generatePasswordResetToken(): {
  token: string;
  expiresAt: string;
} {
  const token = generateSecureToken();
  const expiresAt = new Date(
    Date.now() + SECURITY_LIMITS.passwordResetExpiration
  ).toISOString();

  return { token, expiresAt };
}

/**
 * Check if a token has expired
 */
export function isTokenExpired(expiresAt: string): boolean {
  return new Date() > new Date(expiresAt);
}

/**
 * Check account security status (lockouts, verification cooldowns)
 */
export function checkAccountSecurity(user: {
  loginAttempts?: number;
  lockoutUntil?: string;
  emailVerificationSentAt?: string;
}): AccountSecurityResult {
  const now = new Date();

  // Check if account is locked
  const isLocked = user.lockoutUntil
    ? now < new Date(user.lockoutUntil)
    : false;
  const lockoutExpiresAt = user.lockoutUntil
    ? new Date(user.lockoutUntil)
    : undefined;

  // Calculate remaining login attempts
  const remainingAttempts = isLocked
    ? 0
    : SECURITY_LIMITS.maxLoginAttempts - (user.loginAttempts || 0);

  // Check verification email cooldown
  let canResendVerification = true;
  let verificationCooldownExpiresAt: Date | undefined;

  if (user.emailVerificationSentAt) {
    const lastSent = new Date(user.emailVerificationSentAt);
    const cooldownExpires = new Date(
      lastSent.getTime() + SECURITY_LIMITS.verificationResendCooldown
    );

    if (now < cooldownExpires) {
      canResendVerification = false;
      verificationCooldownExpiresAt = cooldownExpires;
    }
  }

  return {
    isLocked,
    remainingAttempts: isLocked ? undefined : remainingAttempts,
    lockoutExpiresAt,
    canResendVerification,
    verificationCooldownExpiresAt,
  };
}

/**
 * Validate email format
 */
export function validateEmailFormat(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254; // RFC 5321 limit
}

/**
 * Check for disposable email domains (basic list)
 */
export function isDisposableEmail(email: string): boolean {
  const disposableDomains = [
    '10minutemail.com',
    'guerrillamail.com',
    'mailinator.com',
    'tempmail.org',
    'yopmail.com',
    'throwaway.email',
    'temp-mail.org',
  ];

  const domain = email.split('@')[1]?.toLowerCase();
  return domain ? disposableDomains.includes(domain) : false;
}

/**
 * Sanitize email address
 */
export function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Generate user-friendly error messages for memorial context
 */
export const ERROR_MESSAGES = {
  emailExists:
    'An account with this email already exists. Would you like to sign in instead?',
  invalidCredentials: 'The email or password you entered is incorrect.',
  accountLocked:
    'Your account has been temporarily locked for security. Please try again in 15 minutes.',
  emailNotVerified:
    'Please check your email and click the verification link before signing in.',
  verificationExpired:
    "Your verification link has expired. We'll send you a new one.",
  passwordTooWeak:
    'Please choose a stronger password with at least 8 characters, including uppercase and lowercase letters and numbers.',
  invalidEmailFormat: 'Please enter a valid email address.',
  disposableEmail:
    'Please use a permanent email address for your memorial account.',
  networkError:
    "We're having trouble connecting. Please check your internet and try again.",
  verificationCooldown:
    'Please wait before requesting another verification email.',
  unknownError:
    'Something went wrong. Please try again or contact support if the problem persists.',
} as const;

/**
 * Get appropriate error message for user display
 */
export function getErrorMessage(
  errorType: keyof typeof ERROR_MESSAGES
): string {
  return ERROR_MESSAGES[errorType];
}

// Export utility functions as a group
export const passwordSecurity = {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  generateSecureToken,
  generateEmailVerificationToken,
  generatePasswordResetToken,
  isTokenExpired,
  checkAccountSecurity,
  validateEmailFormat,
  isDisposableEmail,
  sanitizeEmail,
  getErrorMessage,
};

export default passwordSecurity;
