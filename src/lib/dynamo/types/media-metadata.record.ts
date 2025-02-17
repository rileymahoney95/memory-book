export interface MediaMetadataRecord {
  // Partition and Sort Keys
  PK: string; // MEMORIAL#<memorialId>
  SK: string; // MEDIA#<timestamp>#<filename>

  // GSI Keys
  GSI1PK: string; // USER#<userId>
  GSI1SK: string; // MEDIA#<timestamp>

  // Attributes
  mediaType: string;
  originalFilename: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
  uploadedBy: string;
  s3Key: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';

  // Optional metadata
  width?: number;
  height?: number;
  duration?: number;
  thumbnailKey?: string;
  processedKey?: string;
}
