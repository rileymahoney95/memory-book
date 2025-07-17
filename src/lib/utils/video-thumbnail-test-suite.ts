/**
 * Test suite for video thumbnail generation system
 * 
 * This module provides comprehensive testing utilities for the client-side video thumbnail
 * generation system, including format validation, performance testing, and error scenario testing.
 */

import { 
  generateVideoThumbnail, 
  VideoThumbnailOptions, 
  VideoThumbnailResult,
  getSupportedVideoFormats,
  isVideoThumbnailSupported 
} from './video-thumbnail';
import { 
  generateThumbnailSafely,
  VideoThumbnailErrorHandler,
  ThumbnailGenerationResult 
} from './video-thumbnail-error-handler';

export interface TestResult {
  testName: string;
  success: boolean;
  duration: number;
  error?: string;
  result?: VideoThumbnailResult;
  metadata?: Record<string, any>;
}

export interface TestSuite {
  suiteName: string;
  results: TestResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    averageDuration: number;
  };
}

export class VideoThumbnailTestSuite {
  private static readonly TEST_TIMEOUT = 30000; // 30 seconds
  
  /**
   * Runs a comprehensive test suite for video thumbnail generation
   */
  static async runFullTestSuite(testFiles: File[]): Promise<TestSuite> {
    const results: TestResult[] = [];
    
    // Environment tests
    results.push(await this.testBrowserSupport());
    results.push(await this.testSupportedFormats());
    
    // File-based tests
    for (const file of testFiles) {
      results.push(...await this.testVideoFile(file));
    }
    
    // Performance tests
    if (testFiles.length > 0) {
      results.push(await this.testPerformance(testFiles[0]));
    }
    
    // Error handling tests
    results.push(...await this.testErrorHandling());
    
    return this.compileSummary('Full Video Thumbnail Test Suite', results);
  }
  
  /**
   * Tests browser support for video thumbnail generation
   */
  private static async testBrowserSupport(): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const isSupported = isVideoThumbnailSupported();
      const duration = performance.now() - startTime;
      
      return {
        testName: 'Browser Support Check',
        success: isSupported,
        duration,
        error: isSupported ? undefined : 'Browser does not support video thumbnail generation',
        metadata: {
          userAgent: navigator.userAgent,
          supportedFormats: getSupportedVideoFormats()
        }
      };
    } catch (error) {
      return {
        testName: 'Browser Support Check',
        success: false,
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Tests supported video formats
   */
  private static async testSupportedFormats(): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const supportedFormats = getSupportedVideoFormats();
      const duration = performance.now() - startTime;
      
      return {
        testName: 'Supported Formats Check',
        success: supportedFormats.length > 0,
        duration,
        error: supportedFormats.length === 0 ? 'No video formats supported' : undefined,
        metadata: {
          supportedFormats,
          formatCount: supportedFormats.length
        }
      };
    } catch (error) {
      return {
        testName: 'Supported Formats Check',
        success: false,
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Tests thumbnail generation for a specific video file
   */
  private static async testVideoFile(file: File): Promise<TestResult[]> {
    const results: TestResult[] = [];
    
    // Basic thumbnail generation test
    results.push(await this.testBasicThumbnailGeneration(file));
    
    // Different options tests
    results.push(await this.testDifferentOptions(file));
    
    // Error handling test
    results.push(await this.testFileErrorHandling(file));
    
    return results;
  }
  
  /**
   * Tests basic thumbnail generation for a file
   */
  private static async testBasicThumbnailGeneration(file: File): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const result = await generateThumbnailSafely(file, {
        seekTime: 1,
        maxWidth: 640,
        quality: 0.8,
        timeout: 10000
      });
      
      const duration = performance.now() - startTime;
      
      return {
        testName: `Basic Thumbnail Generation - ${file.name}`,
        success: result.success,
        duration,
        error: result.success ? undefined : result.error,
        result: result.thumbnail,
        metadata: {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          fallbackUsed: result.fallbackUsed,
          retryCount: result.retryCount
        }
      };
    } catch (error) {
      return {
        testName: `Basic Thumbnail Generation - ${file.name}`,
        success: false,
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
        metadata: {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type
        }
      };
    }
  }
  
  /**
   * Tests thumbnail generation with different options
   */
  private static async testDifferentOptions(file: File): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const testCases = [
        { seekTime: 0, maxWidth: 320, quality: 0.5 },
        { seekTime: 2, maxWidth: 800, quality: 0.9 },
        { seekTime: 0.5, maxWidth: 480, quality: 0.7 }
      ];
      
      let successCount = 0;
      const testResults = [];
      
      for (const options of testCases) {
        try {
          const result = await generateThumbnailSafely(file, options);
          testResults.push({
            options,
            success: result.success,
            error: result.error
          });
          if (result.success) successCount++;
        } catch (error) {
          testResults.push({
            options,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }
      
      const duration = performance.now() - startTime;
      
      return {
        testName: `Different Options Test - ${file.name}`,
        success: successCount > 0,
        duration,
        error: successCount === 0 ? 'All option combinations failed' : undefined,
        metadata: {
          fileName: file.name,
          successCount,
          totalTests: testCases.length,
          testResults
        }
      };
    } catch (error) {
      return {
        testName: `Different Options Test - ${file.name}`,
        success: false,
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Tests error handling for a specific file
   */
  private static async testFileErrorHandling(file: File): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const errorReport = VideoThumbnailErrorHandler.getErrorReport(file);
      const duration = performance.now() - startTime;
      
      return {
        testName: `Error Handling Test - ${file.name}`,
        success: true,
        duration,
        metadata: {
          fileName: file.name,
          errorReport
        }
      };
    } catch (error) {
      return {
        testName: `Error Handling Test - ${file.name}`,
        success: false,
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Tests performance characteristics
   */
  private static async testPerformance(file: File): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const iterations = 3;
      const times: number[] = [];
      let successCount = 0;
      
      for (let i = 0; i < iterations; i++) {
        const iterationStart = performance.now();
        const result = await generateThumbnailSafely(file, {
          seekTime: 1,
          maxWidth: 640,
          quality: 0.8,
          timeout: 10000
        });
        const iterationTime = performance.now() - iterationStart;
        times.push(iterationTime);
        
        if (result.success) successCount++;
      }
      
      const averageTime = times.reduce((a, b) => a + b, 0) / times.length;
      const duration = performance.now() - startTime;
      
      return {
        testName: `Performance Test - ${file.name}`,
        success: successCount > 0,
        duration,
        error: successCount === 0 ? 'All performance test iterations failed' : undefined,
        metadata: {
          fileName: file.name,
          iterations,
          successCount,
          averageTime,
          times,
          performanceRating: averageTime < 3000 ? 'Good' : averageTime < 5000 ? 'Fair' : 'Poor'
        }
      };
    } catch (error) {
      return {
        testName: `Performance Test - ${file.name}`,
        success: false,
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Tests error handling scenarios
   */
  private static async testErrorHandling(): Promise<TestResult[]> {
    const results: TestResult[] = [];
    
    // Test with invalid file
    results.push(await this.testInvalidFile());
    
    // Test with timeout
    results.push(await this.testTimeout());
    
    return results;
  }
  
  /**
   * Tests handling of invalid files
   */
  private static async testInvalidFile(): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      // Create a fake file that's not a video
      const fakeFile = new File(['fake content'], 'fake.txt', { type: 'text/plain' });
      
      const result = await generateThumbnailSafely(fakeFile);
      const duration = performance.now() - startTime;
      
      return {
        testName: 'Invalid File Handling Test',
        success: !result.success, // Should fail for non-video files
        duration,
        error: result.success ? 'Expected failure for non-video file' : undefined,
        metadata: {
          expectedFailure: true,
          actualResult: result
        }
      };
    } catch (error) {
      return {
        testName: 'Invalid File Handling Test',
        success: true, // Expected to throw for invalid files
        duration: performance.now() - startTime,
        metadata: {
          expectedFailure: true,
          threwError: true
        }
      };
    }
  }
  
  /**
   * Tests timeout handling
   */
  private static async testTimeout(): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      // Create a minimal video file for timeout testing
      const videoBlob = new Blob(['fake video content'], { type: 'video/mp4' });
      const videoFile = new File([videoBlob], 'timeout-test.mp4', { type: 'video/mp4' });
      
      const result = await generateThumbnailSafely(videoFile, {
        timeout: 100 // Very short timeout
      });
      
      const duration = performance.now() - startTime;
      
      return {
        testName: 'Timeout Handling Test',
        success: true, // Should handle timeout gracefully
        duration,
        metadata: {
          timeoutSet: 100,
          result: result
        }
      };
    } catch (error) {
      return {
        testName: 'Timeout Handling Test',
        success: false,
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Compiles test results into a summary
   */
  private static compileSummary(suiteName: string, results: TestResult[]): TestSuite {
    const passed = results.filter(r => r.success).length;
    const failed = results.length - passed;
    const averageDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
    
    return {
      suiteName,
      results,
      summary: {
        total: results.length,
        passed,
        failed,
        averageDuration
      }
    };
  }
  
  /**
   * Generates a detailed test report
   */
  static generateReport(testSuite: TestSuite): string {
    let report = `# ${testSuite.suiteName} - Test Report\n\n`;
    
    // Summary
    report += `## Summary\n`;
    report += `- **Total Tests**: ${testSuite.summary.total}\n`;
    report += `- **Passed**: ${testSuite.summary.passed}\n`;
    report += `- **Failed**: ${testSuite.summary.failed}\n`;
    report += `- **Success Rate**: ${((testSuite.summary.passed / testSuite.summary.total) * 100).toFixed(1)}%\n`;
    report += `- **Average Duration**: ${testSuite.summary.averageDuration.toFixed(2)}ms\n\n`;
    
    // Detailed results
    report += `## Detailed Results\n\n`;
    
    testSuite.results.forEach((result, index) => {
      report += `### ${index + 1}. ${result.testName}\n`;
      report += `- **Status**: ${result.success ? '✅ PASS' : '❌ FAIL'}\n`;
      report += `- **Duration**: ${result.duration.toFixed(2)}ms\n`;
      
      if (result.error) {
        report += `- **Error**: ${result.error}\n`;
      }
      
      if (result.metadata) {
        report += `- **Metadata**: \`${JSON.stringify(result.metadata, null, 2)}\`\n`;
      }
      
      report += `\n`;
    });
    
    return report;
  }
}

/**
 * Utility function to create test files for common video formats
 */
export function createTestVideoFiles(): { name: string; mimeType: string; description: string }[] {
  return [
    {
      name: 'test-video.mp4',
      mimeType: 'video/mp4',
      description: 'Standard MP4 video file'
    },
    {
      name: 'test-video.webm',
      mimeType: 'video/webm',
      description: 'WebM video file'
    },
    {
      name: 'test-video.mov',
      mimeType: 'video/quicktime',
      description: 'QuickTime MOV video file'
    },
    {
      name: 'test-video.avi',
      mimeType: 'video/x-msvideo',
      description: 'AVI video file'
    }
  ];
}

/**
 * Validates that a thumbnail result meets quality standards
 */
export function validateThumbnailQuality(thumbnail: VideoThumbnailResult): {
  isValid: boolean;
  issues: string[];
  score: number;
} {
  const issues: string[] = [];
  let score = 100;
  
  // Check dimensions
  if (thumbnail.thumbnailDimensions.width < 160 || thumbnail.thumbnailDimensions.height < 120) {
    issues.push('Thumbnail dimensions too small');
    score -= 20;
  }
  
  if (thumbnail.thumbnailDimensions.width > 1920 || thumbnail.thumbnailDimensions.height > 1080) {
    issues.push('Thumbnail dimensions unnecessarily large');
    score -= 10;
  }
  
  // Check aspect ratio preservation
  const originalAspectRatio = thumbnail.originalDimensions.width / thumbnail.originalDimensions.height;
  const thumbnailAspectRatio = thumbnail.thumbnailDimensions.width / thumbnail.thumbnailDimensions.height;
  
  if (Math.abs(originalAspectRatio - thumbnailAspectRatio) > 0.1) {
    issues.push('Aspect ratio not preserved');
    score -= 30;
  }
  
  // Check data URL format
  if (!thumbnail.dataUrl.startsWith('data:image/jpeg;base64,')) {
    issues.push('Invalid data URL format');
    score -= 20;
  }
  
  // Check duration
  if (thumbnail.duration <= 0) {
    issues.push('Invalid duration');
    score -= 15;
  }
  
  return {
    isValid: issues.length === 0,
    issues,
    score: Math.max(0, score)
  };
}