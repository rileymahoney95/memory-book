// Interface for tracking edit history
export interface EditHistoryEntry {
  editedAt: string;
  editedBy: string;
  field: string;
  oldValue?: string;
  newValue?: string;
  userAgent?: string; // Optional: browser/device info
  ipAddress?: string; // Optional: for security auditing
}

// Interface for media content versioning
export interface ContentVersion {
  version: number;
  content: string;
  createdAt: string;
  createdBy: string;
  changeReason?: string;
}

export interface MediaRecord {
  // Primary Key (DynamoDB: memorialId + mediaId)
  memorialId: string;
  mediaId: string; // DynamoDB sort key (same as uuid)
  uuid: string; // Application identifier

  // Core Attributes
  contentType: string;
  fileSize: number;
  mediaType: string;
  originalFileName: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  s3Key: string;
  status: 'public' | 'private' | 'deleted';
  caption?: string;
  textContent?: string; // For text-type memories (cached content)
  uploadedByUserId: string;

  // Enhanced contributor information
  contributorFirstName?: string;
  contributorLastName?: string;
  contributorRelationship?: string;
  contributorEmail?: string; // Optional: for notifications
  contributorPhone?: string; // Optional: for contact

  // Timestamps
  createdAt: string;
  updatedAt: string;
  lastEditedAt?: string; // Last edit timestamp
  lastEditedBy?: string; // User ID of last editor
  firstEditedAt?: string; // First edit timestamp (different from createdAt)

  // Edit history and versioning
  editHistory?: EditHistoryEntry[]; // Complete edit history
  editCount?: number; // Total number of edits
  contentVersions?: ContentVersion[]; // For text content versioning
  
  // Versioning and organization
  version: number; // DynamoDB optimistic locking version
  schemaVersion?: number; // Schema version for migration compatibility

  // Enhanced metadata
  tags?: string[];
  isSystemGenerated?: boolean; // Indicates if this was created by system
  
  // Media-specific metadata
  width?: number;
  height?: number;
  duration?: number;
  thumbnailKey?: string;
  processedKey?: string;
  clientThumbnail?: {
    dataUrl: string;
    originalDimensions: {
      width: number;
      height: number;
    };
    thumbnailDimensions: {
      width: number;
      height: number;
    };
    duration: number;
  }; // Client-generated thumbnail for immediate display
  metadata?: Record<string, unknown>;

  // Access control
  visibility?: 'public' | 'private' | 'family_only'; // Enhanced visibility options
  accessLevel?: number; // Numeric access level for fine-grained control

  // Deletion and archival tracking
  deletedAt?: string;
  deletedBy?: string; // User who deleted the media
  deletionReason?: string; // Optional reason for deletion
  archivedAt?: string; // If archived instead of deleted
  archivedBy?: string; // User who archived the media

  // Quality and safety
  moderationStatus?: 'pending' | 'approved' | 'flagged' | 'rejected';
  moderatedAt?: string;
  moderatedBy?: string;
  moderationNotes?: string;

  // Usage tracking (optional)
  viewCount?: number;
  lastViewedAt?: string;
  downloadCount?: number;
  lastDownloadedAt?: string;
}
