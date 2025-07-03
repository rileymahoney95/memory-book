import { z } from 'zod';

// Input sanitization helpers
const sanitizeComment = (input: string) => {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential XSS characters
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .substring(0, 1000); // Limit to 1000 characters
};

const sanitizeEditReason = (input: string) => {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential XSS characters
    .substring(0, 200); // Limit to 200 characters
};

// UUID validation helper
const uuidSchema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    'Invalid UUID format'
  );

// Comment validation schemas
export const createCommentSchema = z.object({
  content: z
    .string()
    .min(1, 'Comment cannot be empty')
    .max(1000, 'Comment must be 1000 characters or less')
    .transform(sanitizeComment),
});

export const updateCommentSchema = z.object({
  content: z
    .string()
    .min(1, 'Comment cannot be empty')
    .max(1000, 'Comment must be 1000 characters or less')
    .transform(sanitizeComment),
  editReason: z
    .string()
    .max(200, 'Edit reason must be 200 characters or less')
    .optional()
    .transform((val) => (val ? sanitizeEditReason(val) : undefined)),
});

// Query parameter validation schemas
export const getCommentsQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return 20; // Default limit
      const parsed = parseInt(val, 10);
      if (isNaN(parsed) || parsed < 1) return 20;
      return Math.min(parsed, 100); // Max limit of 100
    }),
  lastKey: z
    .string()
    .optional()
    .transform((val) => {
      if (!val || val === 'undefined' || val === 'null') return undefined;
      try {
        return JSON.parse(val);
      } catch {
        return undefined;
      }
    }),
  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('desc'),
});

export const getLikesQuerySchema = z.object({
  includeRecentLikes: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  limit: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return 5; // Default limit for recent likes
      const parsed = parseInt(val, 10);
      if (isNaN(parsed) || parsed < 1) return 5;
      return Math.min(parsed, 20); // Max limit of 20 for recent likes
    }),
});

export const getMediaWithSocialQuerySchema = z.object({
  includeSocial: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  includeRecentComments: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  includeRecentLikes: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  limit: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return 10; // Default limit
      const parsed = parseInt(val, 10);
      if (isNaN(parsed) || parsed < 1) return 10;
      return Math.min(parsed, 50); // Max limit of 50
    }),
  lastKey: z
    .string()
    .optional()
    .transform((val) => {
      if (!val || val === 'undefined' || val === 'null') return undefined;
      try {
        return JSON.parse(val);
      } catch {
        return undefined;
      }
    }),
});

// Route parameter validation schemas
export const commentRouteParamsSchema = z.object({
  memorialId: uuidSchema,
  mediaId: uuidSchema,
  commentId: uuidSchema.optional(), // Optional for create/list operations
});

export const likeRouteParamsSchema = z.object({
  memorialId: uuidSchema,
  mediaId: uuidSchema,
});

export const mediaRouteParamsSchema = z.object({
  id: uuidSchema, // Memorial ID
});

// Type exports for use in API routes
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
export type GetCommentsQuery = z.infer<typeof getCommentsQuerySchema>;
export type GetLikesQuery = z.infer<typeof getLikesQuerySchema>;
export type GetMediaWithSocialQuery = z.infer<typeof getMediaWithSocialQuerySchema>;
export type CommentRouteParams = z.infer<typeof commentRouteParamsSchema>;
export type LikeRouteParams = z.infer<typeof likeRouteParamsSchema>;
export type MediaRouteParams = z.infer<typeof mediaRouteParamsSchema>;

// Error handling helper function
export function handleValidationError(error: z.ZodError) {
  const formattedErrors = error.errors.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code,
  }));

  return {
    error: 'Validation failed',
    message: 'Request data is invalid',
    details: formattedErrors,
    timestamp: new Date().toISOString(),
  };
}

// Rate limiting validation
export const rateLimitValidation = {
  comments: {
    maxPerHour: 10,
    windowMs: 60 * 60 * 1000, // 1 hour in milliseconds
  },
  likes: {
    maxPerHour: 100,
    windowMs: 60 * 60 * 1000, // 1 hour in milliseconds
  },
};

// Content validation rules
export const contentValidationRules = {
  comment: {
    minLength: 1,
    maxLength: 1000,
    allowedPattern: /^[\s\S]*$/, // Allow all characters including newlines
    forbiddenPatterns: [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, // Script tags
      /javascript:/gi, // JavaScript protocol
      /on\w+\s*=/gi, // Event handlers
    ],
  },
  editReason: {
    maxLength: 200,
  },
};

// Helper function to validate content against forbidden patterns
export function validateContentSafety(content: string): boolean {
  return !contentValidationRules.comment.forbiddenPatterns.some((pattern) =>
    pattern.test(content)
  );
}

// Helper function to extract and validate route parameters
export async function validateRouteParams<T extends z.ZodSchema>(
  params: Promise<any>,
  schema: T
): Promise<z.infer<T>> {
  const resolvedParams = await params;
  const result = schema.safeParse(resolvedParams);
  
  if (!result.success) {
    throw new Error(`Invalid route parameters: ${result.error.message}`);
  }
  
  return result.data;
}