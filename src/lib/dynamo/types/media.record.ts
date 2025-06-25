export interface MediaRecord {
  // Primary Key
  memorialId: string;
  mediaId: string;

  // Attributes
  contentType: string;
  fileSize: number;
  mediaType: string;
  originalFileName: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  s3Key: string;
  status: 'public' | 'private' | 'deleted';
  caption?: string;
  uploadedAt: string;
  uploadedByUserId: string;

  // Contributor information
  contributorFirstName?: string;
  contributorLastName?: string;

  // Optional metadata
  width?: number;
  height?: number;
  duration?: number;
  thumbnailKey?: string;
  processedKey?: string;

  // Deletion tracking
  deletedAt?: string;
}
