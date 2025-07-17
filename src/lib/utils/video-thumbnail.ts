/**
 * Client-side video thumbnail generation utility
 * 
 * This utility generates video thumbnails on the client-side using HTML5 Canvas API
 * to provide instant visual feedback while the server processes high-quality thumbnails.
 * 
 * Features:
 * - Generates thumbnails at 1-second mark (matching Lambda behavior)
 * - Maintains aspect ratio with 640px max width (matching Lambda output)
 * - Handles multiple video formats (mp4, webm, quicktime)
 * - Graceful error handling with fallback
 * - Memory-efficient with proper cleanup
 */

export interface VideoThumbnailOptions {
  /** Time in seconds to capture the thumbnail (default: 1) */
  seekTime?: number;
  /** Maximum width in pixels (default: 640) */
  maxWidth?: number;
  /** JPEG quality (0-1, default: 0.8) */
  quality?: number;
  /** Timeout in milliseconds (default: 10000) */
  timeout?: number;
}

export interface VideoThumbnailResult {
  /** Base64 data URL of the thumbnail */
  dataUrl: string;
  /** Original video dimensions */
  originalDimensions: {
    width: number;
    height: number;
  };
  /** Thumbnail dimensions */
  thumbnailDimensions: {
    width: number;
    height: number;
  };
  /** Video duration in seconds */
  duration: number;
}

export class VideoThumbnailError extends Error {
  constructor(message: string, public cause?: Error) {
    super(message);
    this.name = 'VideoThumbnailError';
  }
}

/**
 * Generates a thumbnail from a video file
 */
export async function generateVideoThumbnail(
  videoFile: File,
  options: VideoThumbnailOptions = {}
): Promise<VideoThumbnailResult> {
  const {
    seekTime = 1,
    maxWidth = 640,
    quality = 0.8,
    timeout = 10000
  } = options;

  // Validate file type
  if (!videoFile.type.startsWith('video/')) {
    throw new VideoThumbnailError(`Invalid file type: ${videoFile.type}. Expected video file.`);
  }

  // Create video element
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.preload = 'metadata';
  video.muted = true; // Required for autoplay in some browsers

  // Create canvas for thumbnail generation
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new VideoThumbnailError('Could not create canvas context');
  }

  // Create object URL for the video file
  const objectUrl = URL.createObjectURL(videoFile);

  try {
    // Load video metadata with timeout
    const videoMetadata = await Promise.race([
      new Promise<{ width: number; height: number; duration: number }>((resolve, reject) => {
        const handleLoadedMetadata = () => {
          if (video.videoWidth === 0 || video.videoHeight === 0) {
            reject(new VideoThumbnailError('Video has no dimensions'));
            return;
          }

          if (video.duration === 0 || isNaN(video.duration)) {
            reject(new VideoThumbnailError('Video has no duration'));
            return;
          }

          resolve({
            width: video.videoWidth,
            height: video.videoHeight,
            duration: video.duration
          });
        };

        const handleError = (error: Event) => {
          console.error('Video metadata loading error:', error);
          reject(new VideoThumbnailError('Failed to load video metadata', error as unknown as Error));
        };

        const handleCanPlayThrough = () => {
          // Sometimes loadedmetadata doesn't fire but canplaythrough does
          if (video.videoWidth > 0 && video.videoHeight > 0 && video.duration > 0) {
            resolve({
              width: video.videoWidth,
              height: video.videoHeight,
              duration: video.duration
            });
          }
        };

        video.addEventListener('loadedmetadata', handleLoadedMetadata, { once: true });
        video.addEventListener('canplaythrough', handleCanPlayThrough, { once: true });
        video.addEventListener('error', handleError, { once: true });
        
        // Set the source and try to load
        video.src = objectUrl;
        video.load(); // Explicitly trigger load
      }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new VideoThumbnailError('Timeout loading video metadata')), timeout);
      })
    ]);

    // Calculate thumbnail dimensions maintaining aspect ratio
    const aspectRatio = videoMetadata.width / videoMetadata.height;
    let thumbnailWidth = Math.min(videoMetadata.width, maxWidth);
    let thumbnailHeight = thumbnailWidth / aspectRatio;

    // Ensure even dimensions for better encoding
    thumbnailWidth = Math.round(thumbnailWidth / 2) * 2;
    thumbnailHeight = Math.round(thumbnailHeight / 2) * 2;

    // Set canvas dimensions
    canvas.width = thumbnailWidth;
    canvas.height = thumbnailHeight;

    // Seek to the desired time (constrained by video duration)
    const actualSeekTime = Math.min(seekTime, videoMetadata.duration - 0.1);
    
    // Generate thumbnail with timeout
    const dataUrl = await Promise.race([
      new Promise<string>((resolve, reject) => {
        const handleSeeked = () => {
          try {
            // Draw video frame to canvas
            ctx.drawImage(video, 0, 0, thumbnailWidth, thumbnailHeight);
            
            // Convert canvas to data URL
            const thumbnailDataUrl = canvas.toDataURL('image/jpeg', quality);
            
            // Validate the generated thumbnail
            if (!thumbnailDataUrl || thumbnailDataUrl === 'data:,') {
              reject(new VideoThumbnailError('Failed to generate thumbnail data URL'));
              return;
            }

            resolve(thumbnailDataUrl);
          } catch (error) {
            reject(new VideoThumbnailError('Failed to draw video frame', error as Error));
          }
        };

        const handleError = (error: Event) => {
          console.error('Video seeking error:', error);
          reject(new VideoThumbnailError('Failed to seek video', error as unknown as Error));
        };

        const handleTimeUpdate = () => {
          // Fallback if seeked event doesn't fire
          if (Math.abs(video.currentTime - actualSeekTime) < 0.5) {
            handleSeeked();
          }
        };

        video.addEventListener('seeked', handleSeeked, { once: true });
        video.addEventListener('timeupdate', handleTimeUpdate, { once: true });
        video.addEventListener('error', handleError, { once: true });
        
        // Try to seek to the desired time
        try {
          video.currentTime = actualSeekTime;
        } catch (seekError) {
          console.warn('Failed to set currentTime, trying alternative approach:', seekError);
          // If setting currentTime fails, try to play and pause
          video.play().then(() => {
            video.pause();
            video.currentTime = actualSeekTime;
          }).catch(() => {
            reject(new VideoThumbnailError('Failed to seek video - cannot play'));
          });
        }
      }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new VideoThumbnailError('Timeout generating thumbnail')), timeout);
      })
    ]);

    return {
      dataUrl,
      originalDimensions: {
        width: videoMetadata.width,
        height: videoMetadata.height
      },
      thumbnailDimensions: {
        width: thumbnailWidth,
        height: thumbnailHeight
      },
      duration: videoMetadata.duration
    };

  } finally {
    // Cleanup resources
    URL.revokeObjectURL(objectUrl);
    video.removeAttribute('src');
    video.load(); // Reset video element
  }
}

/**
 * Generates a thumbnail with fallback to placeholder
 */
export async function generateVideoThumbnailWithFallback(
  videoFile: File,
  options: VideoThumbnailOptions = {}
): Promise<VideoThumbnailResult | null> {
  try {
    return await generateVideoThumbnail(videoFile, options);
  } catch (error) {
    console.warn('Video thumbnail generation failed:', error);
    
    // For QuickTime files, try a more aggressive approach
    if (videoFile.type === 'video/quicktime' || videoFile.type === 'video/mov') {
      console.log('Attempting QuickTime-specific thumbnail generation');
      try {
        return await generateQuickTimeThumbnail(videoFile, options);
      } catch (qtError) {
        console.warn('QuickTime-specific thumbnail generation also failed:', qtError);
      }
    }
    
    return null;
  }
}

/**
 * Specialized QuickTime thumbnail generation
 */
async function generateQuickTimeThumbnail(
  videoFile: File,
  options: VideoThumbnailOptions = {}
): Promise<VideoThumbnailResult> {
  const { maxWidth = 640, quality = 0.8, timeout = 15000 } = options;
  
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.preload = 'metadata';
  
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  if (!ctx) {
    throw new VideoThumbnailError('Could not create canvas context');
  }
  
  const objectUrl = URL.createObjectURL(videoFile);
  
  try {
    // Use a more patient approach for QuickTime files
    return await new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new VideoThumbnailError('QuickTime thumbnail generation timeout'));
      }, timeout);
      
      const cleanup = () => {
        clearTimeout(timeoutId);
        URL.revokeObjectURL(objectUrl);
      };
      
      video.addEventListener('loadeddata', () => {
        console.log('QuickTime video loaded data');
        
        // Set canvas size
        const aspectRatio = video.videoWidth / video.videoHeight;
        const thumbnailWidth = Math.min(video.videoWidth, maxWidth);
        const thumbnailHeight = thumbnailWidth / aspectRatio;
        
        canvas.width = thumbnailWidth;
        canvas.height = thumbnailHeight;
        
        // Try to capture immediately without seeking
        try {
          ctx.drawImage(video, 0, 0, thumbnailWidth, thumbnailHeight);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          
          if (dataUrl && dataUrl !== 'data:,') {
            cleanup();
            resolve({
              dataUrl,
              originalDimensions: {
                width: video.videoWidth,
                height: video.videoHeight
              },
              thumbnailDimensions: {
                width: thumbnailWidth,
                height: thumbnailHeight
              },
              duration: video.duration || 0
            });
          } else {
            reject(new VideoThumbnailError('Failed to generate QuickTime thumbnail'));
          }
        } catch (error) {
          cleanup();
          reject(new VideoThumbnailError('Failed to draw QuickTime video frame', error as Error));
        }
      });
      
      video.addEventListener('error', (error) => {
        cleanup();
        reject(new VideoThumbnailError('QuickTime video loading error', error as unknown as Error));
      });
      
      video.src = objectUrl;
      video.load();
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Checks if the browser supports video thumbnail generation
 */
export function isVideoThumbnailSupported(): boolean {
  try {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    return !!(typeof video.canPlayType === 'function' && ctx && 'createObjectURL' in URL);
  } catch {
    return false;
  }
}

/**
 * Gets supported video formats for thumbnail generation
 */
export function getSupportedVideoFormats(): string[] {
  const video = document.createElement('video');
  const formats = [
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo' // AVI
  ];

  // Use more lenient checking - 'maybe' is also acceptable
  return formats.filter(format => {
    const canPlay = video.canPlayType(format);
    return canPlay !== ''; // Both 'probably' and 'maybe' are acceptable
  });
}

/**
 * Estimates thumbnail generation time based on file size
 */
export function estimateThumbnailGenerationTime(fileSize: number): number {
  // Rough estimation: 1-3 seconds for most files
  const baseSizeInMB = fileSize / (1024 * 1024);
  
  if (baseSizeInMB < 10) return 1000; // 1 second
  if (baseSizeInMB < 50) return 2000; // 2 seconds
  return 3000; // 3 seconds for large files
}