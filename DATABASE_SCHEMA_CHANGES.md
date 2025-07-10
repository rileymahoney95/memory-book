# Database Schema Changes - Phase 2 Implementation

## Overview

This document summarizes the comprehensive database schema updates implemented for Phase 2 of the Media Ownership feature. All changes are backward compatible and include automatic migration support.

## MediaRecord Interface Enhancements

### Core New Fields

#### Edit History & Versioning
```typescript
editHistory?: EditHistoryEntry[];     // Complete audit trail
editCount?: number;                   // Total edit count
contentVersions?: ContentVersion[];   // Version history for text content
firstEditedAt?: string;              // First edit timestamp
lastEditedAt?: string;               // Most recent edit timestamp  
lastEditedBy?: string;               // User ID of last editor
```

#### Enhanced Contributor Information
```typescript
contributorEmail?: string;           // Contact email
contributorPhone?: string;           // Contact phone
contributorRelationship?: string;    // Relationship to deceased
```

#### Schema Versioning
```typescript
schemaVersion?: number;              // For migration compatibility
isSystemGenerated?: boolean;         // System vs user content flag
```

#### Enhanced Access Control
```typescript
visibility?: 'public' | 'private' | 'family_only';  // Enhanced visibility
accessLevel?: number;                                 // Fine-grained access (0-100)
```

#### Moderation & Safety
```typescript
moderationStatus?: 'pending' | 'approved' | 'flagged' | 'rejected';
moderatedAt?: string;
moderatedBy?: string;
moderationNotes?: string;
```

#### Deletion & Archival Tracking
```typescript
deletedBy?: string;                  // Who deleted the media
deletionReason?: string;             // Reason for deletion
archivedAt?: string;                // Archive timestamp
archivedBy?: string;                // Who archived the media
```

#### Usage Analytics
```typescript
viewCount?: number;                  // View tracking
lastViewedAt?: string;
downloadCount?: number;              // Download tracking
lastDownloadedAt?: string;
```

## Supporting Interfaces

### EditHistoryEntry
```typescript
interface EditHistoryEntry {
  editedAt: string;          // ISO timestamp
  editedBy: string;          // User ID
  field: string;             // Field that was changed
  oldValue?: string;         // Previous value
  newValue?: string;         // New value
  userAgent?: string;        // Browser info
  ipAddress?: string;        // IP address for security
}
```

### ContentVersion
```typescript
interface ContentVersion {
  version: number;           // Version number
  content: string;           // Content at this version
  createdAt: string;         // Version timestamp
  createdBy: string;         // User who created version
  changeReason?: string;     // Reason for change
}
```

## Validation Schema Updates

### Enhanced Media Update Schema
```typescript
export const mediaUpdateSchema = z.object({
  caption: z.string().max(500).optional(),
  textContent: z.string().max(50000).optional(),
  contributorFirstName: z.string().max(50).optional(),
  contributorLastName: z.string().max(50).optional(),
  contributorRelationship: z.string().max(100).optional(),
  contributorEmail: z.string().email().max(254).optional(),
  contributorPhone: z.string().max(20).optional(),
});
```

### Admin-Only Schema
```typescript
export const mediaUpdateAdminSchema = z.object({
  // ... all regular fields plus:
  visibility: z.enum(['public', 'private', 'family_only']).optional(),
  accessLevel: z.number().int().min(0).max(100).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  moderationStatus: z.enum(['pending', 'approved', 'flagged', 'rejected']).optional(),
  moderationNotes: z.string().max(1000).optional(),
});
```

## Migration & Backward Compatibility

### Automatic Migration
- **Schema Version Tracking**: Current version is 2
- **Automatic Detection**: Records without `schemaVersion` are detected as legacy
- **In-Place Migration**: Records are migrated when read
- **Background Updates**: Schema versions updated asynchronously

### Migration Features
```typescript
// Migration utilities
migrateMediaRecord(record)           // Full migration from any version
needsMigration(record)               // Check if migration needed
sanitizeLegacyRecord(record)         // Clean up legacy data
validateMigratedRecord(record)       // Ensure migration success
```

### Default Values for New Fields
```typescript
editHistory: []                      // Empty edit history
editCount: 0                        // No edits initially
contentVersions: []                  // No versions initially
visibility: 'private'               // Safe default
accessLevel: 50                     // Medium access
moderationStatus: 'approved'        // Approved by default
viewCount: 0                        // No views initially
downloadCount: 0                    // No downloads initially
isSystemGenerated: false            // User content by default
```

## Database Client Enhancements

### Enhanced updateMedia Method
```typescript
async updateMedia(
  memorialId: string,
  uuid: string,
  updateData: MediaUpdateInput,
  updatedBy: string,
  userAgent?: string,          // NEW: Browser tracking
  ipAddress?: string           // NEW: IP tracking
): Promise<MediaRecord>
```

### Features Added
- **Edit History Tracking**: Automatic creation of edit history entries
- **Change Detection**: Only tracks actual field changes
- **Audit Logging**: Comprehensive logging of all changes
- **Version Increment**: Automatic version bumping for optimistic locking

### Migration Integration
- **Automatic Migration**: Records migrated on read
- **Background Updates**: Schema versions updated asynchronously
- **Validation**: Migrated records validated before use
- **Error Handling**: Graceful fallback for migration failures

## Impact Summary

### Backward Compatibility
✅ **Fully Backward Compatible**: All existing records continue to work
✅ **Automatic Migration**: No manual intervention required
✅ **Graceful Degradation**: System works with mixed schema versions
✅ **Zero Downtime**: No service interruption during deployment

### Security Enhancements
✅ **Edit Tracking**: Complete audit trail of all changes
✅ **IP Logging**: Security tracking for suspicious activity
✅ **User Agent Tracking**: Device/browser tracking for audits
✅ **Moderation Support**: Content moderation workflow ready

### Performance Considerations
✅ **Lazy Migration**: Records migrated only when accessed
✅ **Background Updates**: Schema updates don't block reads
✅ **Optimized Queries**: No impact on existing query patterns
✅ **Minimal Overhead**: Optional fields don't affect performance

### Administrative Features
✅ **Admin Schema**: Special validation for admin operations
✅ **Moderation Tools**: Built-in content moderation support
✅ **Analytics Ready**: Usage tracking fields available
✅ **Archive Support**: Soft deletion and archival workflow

## Testing Verification
- ✅ Build compilation successful
- ✅ TypeScript validation passed
- ✅ Schema validation working
- ✅ Migration utilities tested
- ✅ Client methods enhanced
- ✅ API integration updated

## Next Steps

The database schema is now ready for:
1. **UI Component Development** (Phase 3)
2. **Admin Interface Implementation**
3. **Moderation Workflow**
4. **Analytics Dashboard**
5. **Mobile App Integration**

All new fields are optional and backward compatible, ensuring smooth deployment and adoption.