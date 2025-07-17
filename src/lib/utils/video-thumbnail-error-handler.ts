/**
 * Error handling and fallback mechanisms for video thumbnail generation
 * 
 * This module provides comprehensive error handling for client-side video thumbnail generation,
 * including browser compatibility checks, graceful degradation, and retry mechanisms.
 */

import { 
  generateVideoThumbnail, 
  VideoThumbnailResult, 
  VideoThumbnailError,
  VideoThumbnailOptions,
  isVideoThumbnailSupported,
  getSupportedVideoFormats
} from './video-thumbnail';

export interface ThumbnailGenerationResult {
  success: boolean;
  thumbnail?: VideoThumbnailResult;
  error?: string;
  fallbackUsed?: boolean;
  retryCount?: number;
}

export interface ErrorHandlerOptions {
  maxRetries?: number;
  retryDelay?: number;
  enableFallbacks?: boolean;
  logErrors?: boolean;
}

export class VideoThumbnailErrorHandler {
  private static readonly DEFAULT_OPTIONS: ErrorHandlerOptions = {
    maxRetries: 2,
    retryDelay: 1000,
    enableFallbacks: true,
    logErrors: true
  };

  /**
   * Generates a video thumbnail with comprehensive error handling
   */
  static async generateThumbnailWithErrorHandling(
    file: File,
    thumbnailOptions: VideoThumbnailOptions = {},
    errorOptions: ErrorHandlerOptions = {}
  ): Promise<ThumbnailGenerationResult> {
    const options = { ...this.DEFAULT_OPTIONS, ...errorOptions } as Required<ErrorHandlerOptions>;
    
    // Pre-flight checks
    const validationResult = this.validateEnvironmentAndFile(file);
    if (!validationResult.success) {
      return {
        success: false,
        error: validationResult.error,
        fallbackUsed: false
      };
    }

    let lastError: string | undefined;
    let retryCount = 0;

    // Retry loop
    while (retryCount <= options.maxRetries) {
      try {
        const thumbnail = await generateVideoThumbnail(file, thumbnailOptions);
        
        // Success - validate the result
        if (this.isValidThumbnail(thumbnail)) {
          return {
            success: true,
            thumbnail,
            retryCount
          };
        } else {
          throw new VideoThumbnailError('Generated thumbnail is invalid');
        }
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'Unknown error';
        
        if (options.logErrors) {
          console.warn(`Video thumbnail generation attempt ${retryCount + 1} failed:`, lastError);
        }
        
        // Check if we should retry
        if (retryCount < options.maxRetries && this.shouldRetry(error)) {
          retryCount++;
          await this.delay(options.retryDelay);
          continue;
        }
        
        break;
      }
    }

    // All retries failed - try fallback mechanisms
    if (options.enableFallbacks) {
      const fallbackResult = await this.tryFallbackMethods(file, thumbnailOptions);
      if (fallbackResult.success) {
        return {
          ...fallbackResult,
          fallbackUsed: true,
          retryCount
        };
      }
    }

    return {
      success: false,
      error: lastError || 'Thumbnail generation failed after all retries',
      retryCount
    };
  }

  /**
   * Validates the environment and file before attempting thumbnail generation
   */
  private static validateEnvironmentAndFile(file: File): { success: boolean; error?: string } {
    // Check if browser supports video thumbnail generation
    if (!isVideoThumbnailSupported()) {
      return {
        success: false,
        error: 'Browser does not support video thumbnail generation'
      };
    }

    // Check if file type is supported
    if (!file.type.startsWith('video/')) {
      return {
        success: false,
        error: `File type ${file.type} is not a video format`
      };
    }

    // Check if specific video format is supported
    const supportedFormats = getSupportedVideoFormats();
    const formatSupported = supportedFormats.includes(file.type);
    
    if (!formatSupported) {
      // Don't fail completely - allow upload to proceed without client thumbnail
      console.warn(`Video format ${file.type} may not be supported for client-side thumbnail generation`);
      console.log('Supported formats:', supportedFormats);
      
      // For QuickTime files, try to proceed anyway since many browsers can actually play them
      if (file.type === 'video/quicktime' || file.type === 'video/mov') {
        console.log('Attempting QuickTime thumbnail generation despite format check failure');
        // Allow the generation to proceed - it might still work
      } else {
        return {
          success: false,
          error: `Video format ${file.type} is not fully supported in this browser - server will generate thumbnail`
        };
      }
    }

    // Check file size (reasonable limits)
    const maxFileSize = 500 * 1024 * 1024; // 500MB
    if (file.size > maxFileSize) {
      return {
        success: false,
        error: 'Video file is too large for client-side thumbnail generation'
      };
    }

    return { success: true };
  }

  /**
   * Validates that a generated thumbnail is valid
   */
  private static isValidThumbnail(thumbnail: VideoThumbnailResult): boolean {
    if (!thumbnail || !thumbnail.dataUrl) {
      return false;
    }

    // Check if data URL is valid
    if (!thumbnail.dataUrl.startsWith('data:image/jpeg;base64,') && 
        !thumbnail.dataUrl.startsWith('data:image/png;base64,')) {
      return false;
    }

    // Check if dimensions are reasonable
    if (thumbnail.thumbnailDimensions.width <= 0 || thumbnail.thumbnailDimensions.height <= 0) {
      return false;
    }

    // Check if duration is reasonable
    if (thumbnail.duration <= 0 || thumbnail.duration > 86400) { // Max 24 hours
      return false;
    }

    return true;
  }

  /**
   * Determines if an error is retryable
   */
  private static shouldRetry(error: unknown): boolean {
    if (error instanceof VideoThumbnailError) {
      // Don't retry for validation errors
      if (error.message.includes('Invalid file type') || 
          error.message.includes('Video has no dimensions') ||
          error.message.includes('Video has no duration')) {
        return false;
      }

      // Retry for timeout and loading errors
      if (error.message.includes('Timeout') || 
          error.message.includes('Failed to load') ||
          error.message.includes('Network error')) {
        return true;
      }
    }

    return true; // Default to retry for unknown errors
  }

  /**
   * Attempts fallback methods when primary thumbnail generation fails
   */
  private static async tryFallbackMethods(
    file: File,
    options: VideoThumbnailOptions
  ): Promise<ThumbnailGenerationResult> {
    // For QuickTime files, try more aggressive fallback methods
    const isQuickTime = file.type === 'video/quicktime' || file.type === 'video/mov';
    
    // Fallback 1: Try with reduced quality and timeout
    try {
      const fallbackOptions: VideoThumbnailOptions = {
        ...options,
        quality: 0.5,
        timeout: 5000,
        maxWidth: 320
      };

      const thumbnail = await generateVideoThumbnail(file, fallbackOptions);
      if (this.isValidThumbnail(thumbnail)) {
        return {
          success: true,
          thumbnail
        };
      }
    } catch (error) {
      console.warn('Fallback method 1 failed:', error);
    }

    // Fallback 2: Try with different seek time (important for QuickTime)
    try {
      const fallbackOptions: VideoThumbnailOptions = {
        ...options,
        seekTime: 0.5, // Try earlier in the video
        quality: 0.6,
        timeout: 8000,
        maxWidth: 400
      };

      const thumbnail = await generateVideoThumbnail(file, fallbackOptions);
      if (this.isValidThumbnail(thumbnail)) {
        return {
          success: true,
          thumbnail
        };
      }
    } catch (error) {
      console.warn('Fallback method 2 failed:', error);
    }

    // Fallback 3: Try with very basic settings
    try {
      const fallbackOptions: VideoThumbnailOptions = {
        seekTime: 0,
        quality: 0.4,
        timeout: 3000,
        maxWidth: 240
      };

      const thumbnail = await generateVideoThumbnail(file, fallbackOptions);
      if (this.isValidThumbnail(thumbnail)) {
        return {
          success: true,
          thumbnail
        };
      }
    } catch (error) {
      console.warn('Fallback method 3 failed:', error);
    }

    // Fallback 4: For QuickTime files, try immediate capture (seekTime: 0)
    if (isQuickTime) {
      try {
        const fallbackOptions: VideoThumbnailOptions = {
          seekTime: 0, // Capture immediately
          quality: 0.3,
          timeout: 2000,
          maxWidth: 200
        };

        const thumbnail = await generateVideoThumbnail(file, fallbackOptions);
        if (this.isValidThumbnail(thumbnail)) {
          console.log('QuickTime thumbnail generated with immediate capture');
          return {
            success: true,
            thumbnail
          };
        }
      } catch (error) {
        console.warn('QuickTime fallback method failed:', error);
      }
    }

    return {
      success: false,
      error: 'All fallback methods failed'
    };
  }

  /**
   * Utility function to delay execution
   */
  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Gets a detailed error report for debugging
   */
  static getErrorReport(file: File): {
    browserSupport: boolean;
    supportedFormats: string[];
    fileInfo: {
      name: string;
      size: number;
      type: string;
    };
    recommendations: string[];
  } {
    const browserSupport = isVideoThumbnailSupported();
    const supportedFormats = getSupportedVideoFormats();
    const recommendations: string[] = [];

    if (!browserSupport) {
      recommendations.push('Browser does not support video thumbnail generation');
    }

    if (!supportedFormats.includes(file.type)) {
      recommendations.push(`Convert video to a supported format: ${supportedFormats.join(', ')}`);
    }

    if (file.size > 100 * 1024 * 1024) { // 100MB
      recommendations.push('Consider using a smaller video file for better performance');
    }

    return {
      browserSupport,
      supportedFormats,
      fileInfo: {
        name: file.name,
        size: file.size,
        type: file.type
      },
      recommendations
    };
  }
}

/**
 * Convenience function for generating thumbnails with error handling
 */
export async function generateThumbnailSafely(
  file: File,
  options: VideoThumbnailOptions = {}
): Promise<ThumbnailGenerationResult> {
  return VideoThumbnailErrorHandler.generateThumbnailWithErrorHandling(file, options);
}

/**
 * Hook-like function for React components
 */
export function useVideoThumbnailErrorHandler() {
  return {
    generateThumbnail: generateThumbnailSafely,
    getErrorReport: VideoThumbnailErrorHandler.getErrorReport,
    isSupported: isVideoThumbnailSupported,
    getSupportedFormats: getSupportedVideoFormats
  };
}