export interface MediaRecord {
  // Primary Key
  memorialId: string;
  mediaId: string;

  // Attributes
  status: 'public' | 'private' | 'deleted';
  s3Key: string;
  contentType: string;
  mediaType: string;
  fileSize: number;
  caption?: string;
  originalFileName: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  uploadedByUserId: string;
  uploadedByEmail: string;
  uploadedAt: string;

  // Optional metadata
  width?: number;
  height?: number;
  duration?: number;
  thumbnailKey?: string;
  processedKey?: string;
}
