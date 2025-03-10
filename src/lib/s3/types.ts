export type MediaType = 'image' | 'video' | 'audio' | 'text';

export interface MediaMetadata {
  memorialId: string;
  userId: string;
  uploadedAt: string;
  mediaType: MediaType;
  originalFilename: string;
  fileSize: number;
  mimeType: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  width?: number; // for images/videos
  height?: number; // for images/videos
  duration?: number; // for audio/video
}

export interface PaginationParams {
  limit: number;
  cursor?: string;
}

export interface MediaListResponse {
  items: MediaMetadata[];
  nextCursor?: string;
}

// File size limits in bytes
export const FILE_SIZE_LIMITS = {
  image: 15 * 1024 * 1024, // 15MB
  video: 500 * 1024 * 1024, // 500MB
  audio: 50 * 1024 * 1024, // 50MB
  text: 1 * 1024 * 1024, // 1MB
} as const;

// Allowed MIME types

// export const ALLOWED_MIME_TYPES = {
//   image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const,
//   video: ['video/mp4', 'video/webm', 'video/quicktime'] as const,
//   audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'] as const,
//   text: ['text/plain'] as const,
// } as const;
export const ALLOWED_MIME_TYPES = {
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as string[],
  video: ['video/mp4', 'video/webm', 'video/quicktime'] as string[],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'] as string[],
  text: ['text/plain'] as string[],
} as const;
