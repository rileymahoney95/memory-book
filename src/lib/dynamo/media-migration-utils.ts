import { MediaRecord, EditHistoryEntry } from './types/media.record';

/**
 * Current schema version for media records
 * Increment this when making breaking changes to the schema
 */
export const CURRENT_MEDIA_SCHEMA_VERSION = 2;

/**
 * Migration utilities for MediaRecord backward compatibility
 */

/**
 * Migrate a legacy MediaRecord to the current schema
 */
export function migrateMediaRecord(record: Partial<MediaRecord>): MediaRecord {
  // Set default schema version if not present
  const schemaVersion = record.schemaVersion ?? 1;
  
  // Apply migrations based on schema version
  let migratedRecord = { ...record } as MediaRecord;
  
  if (schemaVersion < 2) {
    migratedRecord = migrateFromV1ToV2(migratedRecord);
  }
  
  // Set the current schema version
  migratedRecord.schemaVersion = CURRENT_MEDIA_SCHEMA_VERSION;
  
  return migratedRecord;
}

/**
 * Migrate from schema version 1 to version 2
 * V1: Basic media record
 * V2: Enhanced with edit history, enhanced contributor info, etc.
 */
function migrateFromV1ToV2(record: Partial<MediaRecord>): MediaRecord {
  const migrated = { ...record } as MediaRecord;
  
  // Set default values for new fields
  migrated.editHistory = migrated.editHistory ?? [];
  migrated.editCount = migrated.editCount ?? 0;
  migrated.contentVersions = migrated.contentVersions ?? [];
  
  // Set default visibility if not present
  if (!migrated.visibility) {
    migrated.visibility = migrated.status === 'public' ? 'public' : 'private';
  }
  
  // Set default access level
  migrated.accessLevel = migrated.accessLevel ?? 50; // Medium access level
  
  // Set default moderation status
  migrated.moderationStatus = migrated.moderationStatus ?? 'approved';
  
  // Initialize usage tracking
  migrated.viewCount = migrated.viewCount ?? 0;
  migrated.downloadCount = migrated.downloadCount ?? 0;
  
  // Set system generation flag
  migrated.isSystemGenerated = migrated.isSystemGenerated ?? false;
  
  return migrated;
}

/**
 * Check if a MediaRecord needs migration
 */
export function needsMigration(record: Partial<MediaRecord>): boolean {
  const schemaVersion = record.schemaVersion ?? 1;
  return schemaVersion < CURRENT_MEDIA_SCHEMA_VERSION;
}

/**
 * Create a default edit history entry for records that were edited before tracking
 */
export function createLegacyEditHistoryEntry(
  record: MediaRecord,
  fieldName: string
): EditHistoryEntry {
  return {
    editedAt: record.lastEditedAt ?? record.updatedAt,
    editedBy: record.lastEditedBy ?? record.uploadedByUserId,
    field: fieldName,
    oldValue: undefined, // We don't have historical data
    newValue: (record as unknown as Record<string, unknown>)[fieldName]?.toString(),
  };
}

/**
 * Sanitize a legacy record to ensure it meets current validation requirements
 */
export function sanitizeLegacyRecord(record: Partial<MediaRecord>): MediaRecord {
  const sanitized = { ...record } as MediaRecord;
  
  // Ensure required fields have defaults
  sanitized.version = sanitized.version ?? 1;
  sanitized.createdAt = sanitized.createdAt ?? new Date().toISOString();
  sanitized.updatedAt = sanitized.updatedAt ?? sanitized.createdAt;
  
  // Sanitize string fields to prevent issues
  if (sanitized.caption) {
    sanitized.caption = sanitized.caption.substring(0, 500);
  }
  
  if (sanitized.textContent) {
    sanitized.textContent = sanitized.textContent.substring(0, 50000);
  }
  
  // Ensure contributor names are valid
  if (sanitized.contributorFirstName) {
    sanitized.contributorFirstName = sanitized.contributorFirstName
      .replace(/[<>]/g, '')
      .substring(0, 50);
  }
  
  if (sanitized.contributorLastName) {
    sanitized.contributorLastName = sanitized.contributorLastName
      .replace(/[<>]/g, '')
      .substring(0, 50);
  }
  
  if (sanitized.contributorRelationship) {
    sanitized.contributorRelationship = sanitized.contributorRelationship
      .replace(/[<>]/g, '')
      .substring(0, 100);
  }
  
  // Validate email format if present
  if (sanitized.contributorEmail && !isValidEmail(sanitized.contributorEmail)) {
    sanitized.contributorEmail = undefined;
  }
  
  return sanitized;
}

/**
 * Simple email validation
 */
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

/**
 * Convert legacy status to new visibility system
 */
export function convertLegacyStatus(
  status: 'public' | 'private' | 'deleted'
): 'public' | 'private' | 'family_only' {
  switch (status) {
    case 'public':
      return 'public';
    case 'private':
      return 'private';
    case 'deleted':
      return 'private'; // Deleted items should be private
    default:
      return 'private';
  }
}

/**
 * Batch migration utility for processing multiple records
 */
export function batchMigrateMediaRecords(
  records: Partial<MediaRecord>[]
): MediaRecord[] {
  return records.map(record => {
    try {
      const sanitized = sanitizeLegacyRecord(record);
      return migrateMediaRecord(sanitized);
    } catch (error) {
      console.error('Error migrating media record:', error, record);
      // Return a minimal valid record if migration fails
      return createMinimalValidRecord(record);
    }
  });
}

/**
 * Create a minimal valid record if migration fails
 */
function createMinimalValidRecord(record: Partial<MediaRecord>): MediaRecord {
  const now = new Date().toISOString();
  
  return {
    memorialId: record.memorialId ?? '',
    mediaId: record.mediaId ?? record.uuid ?? '',
    uuid: record.uuid ?? record.mediaId ?? '',
    contentType: record.contentType ?? 'application/octet-stream',
    fileSize: record.fileSize ?? 0,
    mediaType: record.mediaType ?? 'unknown',
    originalFileName: record.originalFileName ?? 'unknown',
    processingStatus: record.processingStatus ?? 'completed',
    s3Key: record.s3Key ?? '',
    status: record.status ?? 'private',
    uploadedByUserId: record.uploadedByUserId ?? '',
    createdAt: record.createdAt ?? now,
    updatedAt: record.updatedAt ?? now,
    version: record.version ?? 1,
    schemaVersion: CURRENT_MEDIA_SCHEMA_VERSION,
    
    // New fields with defaults
    editHistory: [],
    editCount: 0,
    contentVersions: [],
    visibility: 'private',
    accessLevel: 50,
    moderationStatus: 'approved',
    viewCount: 0,
    downloadCount: 0,
    isSystemGenerated: false,
  };
}

/**
 * Validate that a migrated record meets current requirements
 */
export function validateMigratedRecord(record: MediaRecord): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  
  // Check required fields
  if (!record.memorialId) errors.push('Missing memorialId');
  if (!record.mediaId) errors.push('Missing mediaId');
  if (!record.uuid) errors.push('Missing uuid');
  if (!record.uploadedByUserId) errors.push('Missing uploadedByUserId');
  if (!record.s3Key) errors.push('Missing s3Key');
  
  // Check schema version
  if (!record.schemaVersion || record.schemaVersion < CURRENT_MEDIA_SCHEMA_VERSION) {
    errors.push('Invalid or outdated schema version');
  }
  
  // Check data integrity
  if (record.editHistory && !Array.isArray(record.editHistory)) {
    errors.push('editHistory must be an array');
  }
  
  if (record.contentVersions && !Array.isArray(record.contentVersions)) {
    errors.push('contentVersions must be an array');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}