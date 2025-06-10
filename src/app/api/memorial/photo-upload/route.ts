import { NextRequest, NextResponse } from 'next/server';
import {
  requireAuthentication,
  createAuthErrorResponse,
} from '@/lib/auth-utils';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import {
  photoUploadSchema,
  handleValidationError,
  type PhotoUploadInput,
} from '@/lib/validation/memorial-schemas';
import {
  memorialLogger,
  mediaLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    logApiRequest('POST', '/api/memorial/photo-upload');

    // Use standardized authentication
    const session = await requireAuthentication();

    // Parse and validate request body
    const rawBody = await request.json();

    // Validate input using Zod schema
    const validationResult = photoUploadSchema.safeParse(rawBody);

    if (!validationResult.success) {
      logSecurityEvent('memorial_photo_upload_validation_failed', {
        endpoint: '/api/memorial/photo-upload',
        userId: session.user.id,
        errorCount: validationResult.error.errors.length,
      });

      const errorResponse = handleValidationError(validationResult.error);
      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/memorial/photo-upload',
        400,
        duration,
        session.user.id
      );

      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validatedData: PhotoUploadInput = validationResult.data;

    memorialLogger.info(
      {
        action: 'memorial_photo_upload_request',
        memorialId: validatedData.memorialId,
        userId: session.user.id,
        filename: validatedData.filename.substring(0, 50), // Truncate for security
        contentType: validatedData.contentType,
        isMainPhoto: validatedData.isMainPhoto,
        coverIndex: validatedData.coverIndex,
      },
      'Memorial photo upload request received'
    );

    // Generate upload URL using validated and sanitized data
    const s3Client = new S3MediaStorage();
    const result = await s3Client.createMemorialPhotoUpload(
      validatedData.memorialId,
      session.user.id,
      validatedData.filename,
      validatedData.contentType,
      validatedData.isMainPhoto,
      validatedData.coverIndex
    );

    memorialLogger.info(
      {
        action: 'memorial_photo_upload_url_generated',
        memorialId: validatedData.memorialId,
        userId: session.user.id,
        s3Key: result.key.substring(0, 50), // Truncate for security
        isMainPhoto: validatedData.isMainPhoto,
      },
      'Memorial photo upload URL generated successfully'
    );

    const duration = Date.now() - startTime;
    logApiResponse(
      'POST',
      '/api/memorial/photo-upload',
      200,
      duration,
      session.user.id
    );

    return NextResponse.json({
      ...result,
      message: 'Upload URL generated successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse('POST', '/api/memorial/photo-upload', 401, duration);
      return createAuthErrorResponse();
    }

    // Log error details for debugging (server-side only)
    logError(error as Error, {
      endpoint: '/api/memorial/photo-upload',
      action: 'memorial_photo_upload_failed',
    });

    memorialLogger.error(
      {
        action: 'memorial_photo_upload_error',
        err: error,
      },
      'Memorial photo upload failed with error'
    );

    logApiResponse('POST', '/api/memorial/photo-upload', 500, duration);

    // Return generic error to client
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to generate upload URL. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
