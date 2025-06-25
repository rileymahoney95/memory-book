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
  uploadedByUserId: string;

  // Contributor information
  contributorFirstName?: string;
  contributorLastName?: string;

  // Timestamps
  createdAt: string;
  updatedAt: string;

  // Versioning and organization
  version: number;
  tags?: string[];

  // Optional metadata
  width?: number;
  height?: number;
  duration?: number;
  thumbnailKey?: string;
  processedKey?: string;
  metadata?: Record<string, any>;

  // Deletion tracking
  deletedAt?: string;
}
