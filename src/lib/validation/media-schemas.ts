import { z } from 'zod';
import { 
  sanitizeCaption, 
  sanitizeTextContent, 
  sanitizeName, 
  sanitizeEmail, 
  sanitizePhone,
  sanitizeText
} from '@/lib/security/sanitization';

// Enhanced input sanitization using DOMPurify
const sanitizeString = (input: string) => {
  return sanitizeCaption(input);
};

// Enhanced text content sanitization
const sanitizeTextContentSecure = (input: string) => {
  return sanitizeTextContent(input);
};

// Enhanced sanitization for longer text fields
const sanitizeLongText = (input: string) => {
  return sanitizeText(input, {
    maxLength: 1000,
    preserveWhitespace: false,
    allowRichText: false,
    strict: true,
  }).sanitized;
};

// Enhanced email sanitization
const sanitizeEmailSecure = (input: string) => {
  return sanitizeEmail(input);
};

// Enhanced phone number sanitization
const sanitizePhoneSecure = (input: string) => {
  return sanitizePhone(input);
};

// Text content validation helper function
export function validateTextContentLength(content: string) {
  const characterCount = content.length;
  const wordCount = content.split(/\s+/).filter(word => word.length > 0).length;
  
  return {
    isValid: characterCount <= 50000,
    characterCount,
    wordCount,
    remainingCharacters: 50000 - characterCount,
    isNearLimit: characterCount > 45000, // Warn when approaching limit
    isEmpty: characterCount === 0,
  };
}

// Text content preprocessing for storage
export function preprocessTextContent(content: string): string {
  if (!content) return '';
  
  // Trim whitespace and normalize line endings
  return content.trim().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

// Caption schema for all media types
const captionSchema = z
  .string()
  .max(500, 'Caption must be 500 characters or less')
  .optional()
  .transform((val) => (val ? sanitizeString(val) : undefined));

// Text content schema for text-type memories
const textContentSchema = z
  .string()
  .max(50000, 'Text content must be 50,000 characters or less')
  .optional()
  .transform((val) => (val ? sanitizeTextContentSecure(val) : undefined));

// Contributor name schema
const contributorNameSchema = z
  .string()
  .max(50, 'Name must be 50 characters or less')
  .regex(/^[a-zA-Z\s\-'\.\"àáâãäåçèéêëìíîïðñòóôõöøùúûüýÿ]*$/, 'Name contains invalid characters')
  .optional()
  .transform((val) => (val ? sanitizeName(val) : undefined));

// Contributor relationship schema
const contributorRelationshipSchema = z
  .string()
  .max(100, 'Relationship must be 100 characters or less')
  .optional()
  .transform((val) => (val ? sanitizeString(val) : undefined));

// Enhanced contributor schemas
const contributorEmailSchema = z
  .string()
  .email('Invalid email format')
  .max(254, 'Email must be 254 characters or less')
  .optional()
  .transform((val) => (val ? sanitizeEmailSecure(val) : undefined));

const contributorPhoneSchema = z
  .string()
  .max(20, 'Phone number must be 20 characters or less')
  .regex(/^[\d\s\-\+\(\)\.]*$/, 'Phone number contains invalid characters')
  .optional()
  .transform((val) => (val ? sanitizePhoneSecure(val) : undefined));

// Edit history entry schema
const editHistoryEntrySchema = z.object({
  editedAt: z.string().datetime('Invalid datetime format'),
  editedBy: z.string().uuid('Invalid user ID format'),
  field: z.string().min(1, 'Field name is required'),
  oldValue: z.string().optional(),
  newValue: z.string().optional(),
  userAgent: z.string().max(500).optional(),
  ipAddress: z.string().ip().optional(),
});

// Content version schema
const contentVersionSchema = z.object({
  version: z.number().int().positive('Version must be a positive integer'),
  content: z.string().max(50000, 'Content must be 50,000 characters or less'),
  createdAt: z.string().datetime('Invalid datetime format'),
  createdBy: z.string().uuid('Invalid user ID format'),
  changeReason: z.string().max(500).optional(),
});

// Enhanced access control schemas
const visibilitySchema = z.enum(['public', 'private', 'family_only']);
const moderationStatusSchema = z.enum(['pending', 'approved', 'flagged', 'rejected']);
const accessLevelSchema = z.number().int().min(0).max(100);

// Moderation schema
const moderationSchema = z.object({
  status: moderationStatusSchema,
  moderatedAt: z.string().datetime().optional(),
  moderatedBy: z.string().uuid().optional(),
  notes: z.string().max(1000).optional().transform((val) => (val ? sanitizeLongText(val) : undefined)),
});

// Deletion tracking schema
const deletionTrackingSchema = z.object({
  deletedBy: z.string().uuid('Invalid user ID format'),
  deletionReason: z.string().max(500).optional().transform((val) => (val ? sanitizeString(val) : undefined)),
});

// Archive tracking schema  
const archiveTrackingSchema = z.object({
  archivedBy: z.string().uuid('Invalid user ID format'),
  archivedAt: z.string().datetime('Invalid datetime format'),
});

// Media Update Schema - All fields optional for partial updates
export const mediaUpdateSchema = z
  .object({
    caption: captionSchema,
    textContent: textContentSchema,
    contributorFirstName: contributorNameSchema,
    contributorLastName: contributorNameSchema,
    contributorRelationship: contributorRelationshipSchema,
    contributorEmail: contributorEmailSchema,
    contributorPhone: contributorPhoneSchema,
  })
  .strict() // Reject unknown fields
  .refine(
    (data) => {
      // Ensure at least one field is provided for update
      return Object.values(data).some(value => value !== undefined);
    },
    {
      message: 'At least one field must be provided for update',
      path: ['caption'], // Show error on first field
    }
  );

// Enhanced Media Update Schema with admin fields
export const mediaUpdateAdminSchema = z
  .object({
    // Basic fields (same as regular update)
    caption: captionSchema,
    textContent: textContentSchema,
    contributorFirstName: contributorNameSchema,
    contributorLastName: contributorNameSchema,
    contributorRelationship: contributorRelationshipSchema,
    contributorEmail: contributorEmailSchema,
    contributorPhone: contributorPhoneSchema,
    
    // Admin-only fields
    visibility: visibilitySchema.optional(),
    accessLevel: accessLevelSchema.optional(),
    tags: z.array(z.string().max(50)).max(20).optional(),
    moderationStatus: moderationStatusSchema.optional(),
    moderationNotes: z.string().max(1000).optional().transform((val) => (val ? sanitizeLongText(val) : undefined)),
  })
  .strict();

// Media Creation Schema - for creating new media records
export const mediaCreateSchema = z
  .object({
    memorialId: z.string().uuid('Invalid memorial ID format'),
    filename: z.string().min(1, 'Filename is required').max(255),
    contentType: z.string().min(1, 'Content type is required'),
    mediaType: z.enum(['image', 'video', 'audio', 'text']),
    fileSize: z.number().int().positive('File size must be positive'),
    uploadedByUserId: z.string().uuid('Invalid user ID format'),
    
    // Optional fields
    caption: captionSchema,
    textContent: textContentSchema,
    contributorFirstName: contributorNameSchema,
    contributorLastName: contributorNameSchema,
    contributorRelationship: contributorRelationshipSchema,
    contributorEmail: contributorEmailSchema,
    contributorPhone: contributorPhoneSchema,
    tags: z.array(z.string().max(50)).max(20).optional(),
  })
  .strict();

// Edit History Entry Schema for API
export const editHistoryEntryCreateSchema = z
  .object({
    field: z.string().min(1, 'Field name is required'),
    oldValue: z.string().optional(),
    newValue: z.string().optional(),
    userAgent: z.string().max(500).optional(),
    ipAddress: z.string().ip().optional(),
  })
  .strict();

// Content Version Schema for API
export const contentVersionCreateSchema = z
  .object({
    content: z.string().max(50000, 'Content must be 50,000 characters or less'),
    changeReason: z.string().max(500).optional(),
  })
  .strict();

// Media ID parameter validation
export const mediaIdSchema = z
  .object({
    memorialId: z.string().uuid('Invalid memorial ID format'),
    uuid: z.string().uuid('Invalid media UUID format'),
  })
  .strict();

// Export validation error handler
export const handleMediaValidationError = (error: z.ZodError) => {
  const errors = error.errors.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code,
  }));

  return {
    error: 'Media validation failed',
    details: errors,
    timestamp: new Date().toISOString(),
  };
};

// Export sanitization utilities
export const sanitizeMediaInput = {
  caption: sanitizeString,
  textContent: sanitizeTextContentSecure,
  contributorName: sanitizeName,
  longText: sanitizeLongText,
  email: sanitizeEmailSecure,
  phone: sanitizePhoneSecure,
};

// Schema exports for reuse
export {
  editHistoryEntrySchema,
  contentVersionSchema,
  visibilitySchema,
  moderationStatusSchema,
  accessLevelSchema,
  moderationSchema,
  deletionTrackingSchema,
  archiveTrackingSchema,
};

// Type exports for TypeScript
export type MediaUpdateInput = z.infer<typeof mediaUpdateSchema>;
export type MediaUpdateAdminInput = z.infer<typeof mediaUpdateAdminSchema>;
export type MediaCreateInput = z.infer<typeof mediaCreateSchema>;
export type MediaIdInput = z.infer<typeof mediaIdSchema>;
export type EditHistoryEntryInput = z.infer<typeof editHistoryEntryCreateSchema>;
export type ContentVersionInput = z.infer<typeof contentVersionCreateSchema>;

// Additional type exports for the interfaces
export type EditHistoryEntry = z.infer<typeof editHistoryEntrySchema>;
export type ContentVersion = z.infer<typeof contentVersionSchema>;
export type ModerationData = z.infer<typeof moderationSchema>;
export type DeletionTrackingData = z.infer<typeof deletionTrackingSchema>;
export type ArchiveTrackingData = z.infer<typeof archiveTrackingSchema>;