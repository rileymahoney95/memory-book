import { z } from 'zod';
import { 
  validatePasswordStrength,
  validateEmailFormat,
  sanitizeEmail,
  isDisposableEmail,
} from '@/lib/auth/password-utils';
import { sanitizeName } from '@/lib/security/sanitization';

// Enhanced email validation with security checks
const emailSchema = z
  .string()
  .min(1, 'Email is required')
  .max(254, 'Email must be 254 characters or less') // RFC 5321 limit
  .transform((email) => sanitizeEmail(email))
  .refine((email) => validateEmailFormat(email), {
    message: 'Please enter a valid email address',
  })
  .refine((email) => !isDisposableEmail(email), {
    message: 'Please use a permanent email address for your memorial account',
  });

// Password validation schema
const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  .max(128, 'Password cannot exceed 128 characters')
  .refine((password) => {
    const validation = validatePasswordStrength(password);
    return validation.isValid;
  }, {
    message: 'Please choose a stronger password with at least 8 characters, including uppercase and lowercase letters and numbers',
  });

// Name validation schema
const nameSchema = z
  .string()
  .min(1, 'Name is required')
  .max(100, 'Name must be 100 characters or less')
  .transform((name) => sanitizeName(name.trim()));

// Token validation schema (for email verification tokens)
const tokenSchema = z
  .string()
  .min(1, 'Token is required')
  .regex(/^[a-f0-9]+$/i, 'Invalid token format')
  .min(32, 'Token is too short')
  .max(128, 'Token is too long');

// Registration request schema
export const registerRequestSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    name: nameSchema,
    confirmPassword: z.string().min(1, 'Password confirmation is required'),
  })
  .strict() // Reject unknown fields
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'], // Show error on confirmPassword field
  });

// Login request schema
export const loginRequestSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
  })
  .strict();

// Email verification request schema
export const emailVerificationSchema = z
  .object({
    token: tokenSchema,
    email: emailSchema,
  })
  .strict();

// Resend verification request schema
export const resendVerificationSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

// Response schemas for type safety
export const authSuccessResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  verificationSent: z.boolean().optional(),
});

export const authErrorResponseSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  error: z.string(),
  details: z.record(z.unknown()).optional(),
  cooldownRemaining: z.number().optional(),
});

// Union type for all auth responses
export const authResponseSchema = z.union([
  authSuccessResponseSchema,
  authErrorResponseSchema,
]);

// Error handler for Zod validation errors
export const handleAuthValidationError = (error: z.ZodError) => {
  const errors = error.errors.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code,
  }));

  return {
    success: false,
    error: 'validation_failed',
    message: 'Please check your input and try again',
    details: { errors },
    timestamp: new Date().toISOString(),
  };
};

// Custom validation helper for password strength with detailed feedback
export const validatePasswordWithDetails = (password: string) => {
  const validation = validatePasswordStrength(password);
  
  if (!validation.isValid) {
    return {
      isValid: false,
      error: 'weak_password',
      message: 'Please choose a stronger password',
      details: {
        errors: validation.errors,
        suggestions: validation.suggestions,
        score: validation.score,
      },
    };
  }
  
  return { isValid: true };
};

// Type exports for TypeScript
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type EmailVerificationRequest = z.infer<typeof emailVerificationSchema>;
export type ResendVerificationRequest = z.infer<typeof resendVerificationSchema>;
export type AuthSuccessResponse = z.infer<typeof authSuccessResponseSchema>;
export type AuthErrorResponse = z.infer<typeof authErrorResponseSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;

// Utility function to validate and parse auth requests
export const parseAuthRequest = async <T>(
  request: Request,
  schema: z.ZodSchema<T>
): Promise<{ success: true; data: T } | { success: false; error: ReturnType<typeof handleAuthValidationError> }> => {
  try {
    const body = await request.json();
    const data = schema.parse(body);
    return { success: true, data };
  } catch (err) {
    if (err instanceof z.ZodError) {
      return { success: false, error: handleAuthValidationError(err) };
    }
    return {
      success: false,
      error: {
        success: false,
        error: 'invalid_json',
        message: 'Invalid request format',
        details: {
          errors: []
        },
        timestamp: new Date().toISOString(),
      },
    };
  }
};

// Validation utilities for URL parameters
export const validateUrlParams = {
  token: (token: string | null) => {
    if (!token) return { isValid: false, error: 'Token is required' };
    try {
      tokenSchema.parse(token);
      return { isValid: true };
    } catch {
      return { isValid: false, error: 'Invalid token format' };
    }
  },
  
  email: (email: string | null) => {
    if (!email) return { isValid: false, error: 'Email is required' };
    try {
      emailSchema.parse(email);
      return { isValid: true };
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { isValid: false, error: err.errors[0]?.message || 'Invalid email' };
      }
      return { isValid: false, error: 'Invalid email format' };
    }
  },
};

// Export schemas for direct use
export {
  emailSchema,
  passwordSchema,
  nameSchema,
  tokenSchema,
};