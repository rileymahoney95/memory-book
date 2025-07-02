import { z } from 'zod';
import {
  MemorialStatus,
  MemorialVisibility,
} from '@/app/constants/memorial.constants';

// Input sanitization helper
const sanitizeString = (input: string) => {
  return input
    .trim()
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .replace(/[<>]/g, '') // Remove potential XSS characters
    .substring(0, 1000); // Limit length
};

// Input sanitization helper for text areas (preserves formatting)
const sanitizeTextArea = (input: string) => {
  return input
    .replace(/[<>]/g, '') // Remove potential XSS characters
    .substring(0, 15000); // Limit length to 15,000 characters
};

// Transform function for sanitizing strings (kept for potential future use)
// const sanitizedString = z.string().transform(sanitizeString);

// Base validation schemas
const nameSchema = z
  .string()
  .min(1, 'Name is required')
  .max(50, 'Name must be 50 characters or less')
  .regex(/^[a-zA-Z\s\-'\.\"]+$/, 'Name contains invalid characters')
  .transform(sanitizeString);

const optionalNameSchema = z
  .string()
  .max(50, 'Name must be 50 characters or less')
  .regex(/^[a-zA-Z\s\-'\.\"]*$/, 'Name contains invalid characters')
  .optional()
  .transform((val) => (val ? sanitizeString(val) : undefined));

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((date) => {
    const parsed = new Date(date);
    return !isNaN(parsed.getTime()) && parsed <= new Date();
  }, 'Date must be valid and not in the future');

const optionalDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .optional()
  .refine((date) => {
    if (!date) return true;
    const parsed = new Date(date);
    return !isNaN(parsed.getTime()) && parsed <= new Date();
  }, 'Date must be valid and not in the future');

const textAreaSchema = z
  .string()
  .max(15000, 'Text must be 15000 characters or less')
  .optional()
  .transform((val) => (val ? sanitizeTextArea(val) : undefined));

const shortTextSchema = z
  .string()
  .max(500, 'Text must be 500 characters or less')
  .optional()
  .transform((val) => (val ? sanitizeString(val) : undefined));

const urlSchema = z
  .string()
  .optional()
  .transform((val) => {
    // Convert empty strings to undefined to make validation truly optional
    if (!val || val.trim() === '') return undefined;
    return val.trim();
  })
  .refine((val) => {
    // Only validate URL format if a value is provided
    if (!val) return true;
    try {
      new URL(val);
      return true;
    } catch {
      return false;
    }
  }, 'Must be a valid URL')
  .refine((val) => {
    // Check length only if value exists
    if (!val) return true;
    return val.length <= 2000;
  }, 'URL must be 2000 characters or less');

const slugSchema = z
  .string()
  .min(1, 'Slug is required')
  .max(100, 'Slug must be 100 characters or less')
  .regex(
    /^[a-z0-9\-]+$/,
    'Slug can only contain lowercase letters, numbers, and hyphens'
  )
  .transform((val) => val.toLowerCase().replace(/\s+/g, '-'));

// Memorial Creation Schema
export const createMemorialSchema = z
  .object({
    firstName: nameSchema,
    middleName: optionalNameSchema,
    lastName: nameSchema,
    nickname: optionalNameSchema,
    dateOfBirth: dateSchema,
    dateOfDeath: dateSchema,
    shortBio: textAreaSchema,
    ownerUserId: z.string().uuid('Invalid user ID format'),
    slug: slugSchema.optional(),
    visibility: z
      .nativeEnum(MemorialVisibility)
      .default(MemorialVisibility.PRIVATE),
    memorialType: z.enum(['virtual', 'physical']).default('virtual'),
  })
  .strict() // Reject unknown fields
  .refine(
    (data) => {
      // Ensure death date is after birth date
      const birthDate = new Date(data.dateOfBirth);
      const deathDate = new Date(data.dateOfDeath);
      return deathDate >= birthDate;
    },
    {
      message: 'Date of passing must be after date of birth',
      path: ['dateOfDeath'],
    }
  );

// Memorial Update Schema - All fields optional for partial updates
export const updateMemorialSchema = z
  .object({
    firstName: nameSchema.optional(),
    middleName: optionalNameSchema,
    lastName: nameSchema.optional(),
    nickname: optionalNameSchema,
    dateOfBirth: optionalDateSchema,
    dateOfDeath: optionalDateSchema,
    shortBio: textAreaSchema,
    obituary: textAreaSchema,
    serviceCaption: textAreaSchema,
    serviceDate: z
      .string()
      .optional()
      .refine((dateStr) => {
        if (!dateStr) return true; // Allow empty/undefined

        // Try to parse various datetime formats
        const parsed = new Date(dateStr);
        return !isNaN(parsed.getTime());
      }, 'Service date must be a valid date or datetime')
      .transform((dateStr) => {
        if (!dateStr) return undefined;

        // Normalize the datetime string for consistency
        // Accept formats like: "2025-06-09T22:16", "2025-06-09", "2025-06-09T22:16:00"
        const parsed = new Date(dateStr);
        return parsed.toISOString(); // Store as ISO string for DynamoDB
      }),
    location: shortTextSchema,
    address: shortTextSchema,
    serviceUrl: urlSchema,
    visibility: z.nativeEnum(MemorialVisibility).optional(),
    status: z.nativeEnum(MemorialStatus).optional(),
    memorialPhoto: urlSchema,
    memorialPhotoKey: z.string().max(500).optional(),
    coverPhotos: z
      .array(z.string().url())
      .max(10, 'Maximum 10 cover photos allowed')
      .optional(),
    coverPhotoKeys: z
      .array(z.string().max(500))
      .max(10, 'Maximum 10 cover photo keys allowed')
      .optional(),
    paymentInfo: z
      .object({
        paymentId: z.string().min(1, 'Payment ID is required'),
        paymentAmount: z.number().int().positive().nullable(),
        paymentDate: z.string().min(1, 'Payment date is required'),
        paymentStatus: z.string().min(1, 'Payment status is required'),
        planId: z.string().min(1, 'Plan ID is required'),
      })
      .optional(),
  })
  .strict()
  .refine(
    (data) => {
      // If both birth and death dates are provided, ensure death is after birth
      if (data.dateOfBirth && data.dateOfDeath) {
        const birthDate = new Date(data.dateOfBirth);
        const deathDate = new Date(data.dateOfDeath);
        return deathDate >= birthDate;
      }
      return true;
    },
    {
      message: 'Date of passing must be after date of birth',
      path: ['dateOfDeath'],
    }
  );

// Memorial Search Schema
export const searchMemorialSchema = z
  .object({
    firstName: z
      .string()
      .max(50, 'First name must be 50 characters or less')
      .regex(/^[a-zA-Z\s\-'\.\"]*$/, 'First name contains invalid characters')
      .optional()
      .transform((val) => (val ? sanitizeString(val) : undefined)),
    lastName: z
      .string()
      .max(50, 'Last name must be 50 characters or less')
      .regex(/^[a-zA-Z\s\-'\.\"]*$/, 'Last name contains invalid characters')
      .optional()
      .transform((val) => (val ? sanitizeString(val) : undefined)),
    limit: z
      .string()
      .regex(/^\d+$/, 'Limit must be a number')
      .transform((val) => parseInt(val, 10))
      .refine(
        (val) => val >= 1 && val <= 100,
        'Limit must be between 1 and 100'
      )
      .default('20')
      .catch(20), // Default to 20 if parsing fails
  })
  .strict()
  .refine(
    (data) => {
      // Require at least one search parameter
      return data.firstName || data.lastName;
    },
    {
      message:
        'At least one search parameter (firstName or lastName) is required',
      path: ['firstName'],
    }
  );

// Photo Upload Schema
export const photoUploadSchema = z
  .object({
    memorialId: z.string().uuid('Invalid memorial ID format'),
    filename: z
      .string()
      .min(1, 'Filename is required')
      .max(255, 'Filename must be 255 characters or less')
      .regex(
        /^(?!\.)(?!.*\.\.)(?!.*\/)(?!.*\\)[a-zA-Z0-9 _.-]+$/,
        'Filename contains invalid characters or unsafe patterns'
      ),
    contentType: z
      .string()
      .regex(/^image\/(jpeg|jpg|png|gif|webp)$/, 'Invalid image content type'),
    isMainPhoto: z.boolean().default(true),
    coverIndex: z
      .number()
      .int('Cover index must be an integer')
      .min(0, 'Cover index must be non-negative')
      .max(9, 'Cover index must be less than 10')
      .optional(),
  })
  .strict();

// Media Upload Schema
export const mediaUploadSchema = z
  .object({
    memorialId: z.string().uuid('Invalid memorial ID format'),
    filename: z
      .string()
      .min(1, 'Filename is required')
      .max(255, 'Filename must be 255 characters or less')
      .regex(
        /^(?!\.)(?!.*\.\.)(?!.*\/)(?!.*\\)[a-zA-Z0-9 _.-]+$/,
        'Filename contains invalid characters or unsafe patterns'
      ),
    contentType: z
      .string()
      .regex(/^(image|video|audio)\/[\w\-\.]+$/, 'Invalid content type'),
    mediaType: z.enum(['image', 'video', 'audio']),
    fileSize: z
      .number()
      .int('File size must be an integer')
      .min(1, 'File size must be positive')
      .max(100 * 1024 * 1024, 'File size must be less than 100MB'), // 100MB limit
    userId: z.string().uuid('Invalid user ID format').optional(),
  })
  .strict();

// Memorial ID parameter validation
export const memorialIdSchema = z
  .object({
    id: z.string().uuid('Invalid memorial ID format'),
  })
  .strict();

// User ID parameter validation
export const userIdSchema = z
  .object({
    userId: z.string().uuid('Invalid user ID format'),
  })
  .strict();

// Export validation error handler
export const handleValidationError = (error: z.ZodError) => {
  const errors = error.errors.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code,
  }));

  return {
    error: 'Validation failed',
    details: errors,
    timestamp: new Date().toISOString(),
  };
};

// Export sanitization utilities
export const sanitizeInput = {
  string: sanitizeString,
  textArea: sanitizeTextArea,
  html: (input: string) => {
    return input
      .replace(/[<>]/g, '') // Remove HTML tags
      .replace(/javascript:/gi, '') // Remove javascript: protocols
      .replace(/on\w+\s*=/gi, '') // Remove event handlers
      .trim();
  },
  filename: (input: string) => {
    return input
      .replace(/[^a-zA-Z0-9\-_\.\s]/g, '') // Only allow safe filename characters
      .replace(/\.\./g, '.') // Prevent directory traversal
      .trim();
  },
};

// Type exports for TypeScript
export type CreateMemorialInput = z.infer<typeof createMemorialSchema>;
export type UpdateMemorialInput = z.infer<typeof updateMemorialSchema>;
export type SearchMemorialInput = z.infer<typeof searchMemorialSchema>;
export type PhotoUploadInput = z.infer<typeof photoUploadSchema>;
export type MediaUploadInput = z.infer<typeof mediaUploadSchema>;
