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

export async function POST(request: NextRequest) {
  try {
    // Use standardized authentication
    const session = await requireAuthentication();

    // Parse and validate request body
    const rawBody = await request.json();

    // Validate input using Zod schema
    const validationResult = photoUploadSchema.safeParse(rawBody);

    if (!validationResult.success) {
      const errorResponse = handleValidationError(validationResult.error);
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validatedData: PhotoUploadInput = validationResult.data;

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

    return NextResponse.json({
      ...result,
      message: 'Upload URL generated successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      return createAuthErrorResponse();
    }

    // Log error details for debugging (server-side only)
    console.error('Memorial photo upload error:', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });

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
