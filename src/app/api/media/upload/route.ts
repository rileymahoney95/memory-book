import { NextRequest, NextResponse } from 'next/server';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import { ALLOWED_MIME_TYPES } from '@/lib/s3/types';
import { mediaLogger, logSecurityEvent, logError } from '@/lib/logger';

const s3Storage = new S3MediaStorage();

// Enhanced CORS configuration with origin validation
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'https://memorybook.vercel.app', // Add your production domain
  process.env.NEXT_PUBLIC_APP_URL,
].filter(Boolean);

function validateOrigin(origin: string | null): boolean {
  if (process.env.NODE_ENV === 'development') {
    return true; // Allow all origins in development
  }

  if (!origin) return false;
  return ALLOWED_ORIGINS.includes(origin);
}

function setCorsHeaders(response: NextResponse, origin: string | null) {
  if (validateOrigin(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin || '*');
  }
  response.headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  response.headers.set(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization'
  );
  response.headers.set('Access-Control-Allow-Credentials', 'true');
  return response;
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const origin = request.headers.get('origin');

  try {
    mediaLogger.info(
      {
        action: 'media_upload_request',
        origin,
        userAgent: request.headers.get('user-agent'),
      },
      'Media upload request received'
    );

    // Validate origin for security
    if (!validateOrigin(origin)) {
      logSecurityEvent('cors_violation', {
        endpoint: '/api/media/upload',
        origin,
        userAgent: request.headers.get('user-agent'),
      });

      const response = NextResponse.json(
        { error: 'Origin not allowed' },
        { status: 403 }
      );
      return setCorsHeaders(response, origin);
    }

    const body = await request.json();
    const { memorialId, userId, mediaType, filename, contentType, fileSize } =
      body;

    // Validate required fields
    if (!memorialId || !userId || !mediaType || !filename || !contentType) {
      mediaLogger.warn(
        {
          action: 'media_upload_validation_failed',
          memorialId,
          userId,
          mediaType,
          hasFilename: !!filename,
          hasContentType: !!contentType,
        },
        'Missing required fields for media upload'
      );

      const response = NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
      return setCorsHeaders(response, origin);
    }

    // Validate content type
    const allowedTypes =
      ALLOWED_MIME_TYPES[mediaType as keyof typeof ALLOWED_MIME_TYPES];
    if (!allowedTypes || !allowedTypes.includes(contentType)) {
      logSecurityEvent('invalid_content_type', {
        endpoint: '/api/media/upload',
        mediaType,
        contentType,
        userId,
        memorialId,
      });

      mediaLogger.warn(
        {
          action: 'media_upload_invalid_content_type',
          mediaType,
          contentType,
          allowedTypes,
          userId,
          memorialId,
        },
        'Invalid content type for media upload'
      );

      const response = NextResponse.json(
        { error: 'Invalid content type for the specified media type' },
        { status: 400 }
      );
      return setCorsHeaders(response, origin);
    }

    // Log file size for monitoring
    mediaLogger.info(
      {
        action: 'media_upload_details',
        memorialId,
        userId,
        mediaType,
        contentType,
        fileSize,
        filename: filename.substring(0, 50), // Truncate for logging
      },
      `Media upload: ${mediaType} file (${Math.round(fileSize / 1024)}KB)`
    );

    // Generate UUID for this media upload
    const uuid = crypto.randomUUID();

    // Generate presigned URL
    const presignedData = await s3Storage.createUploadPresignedPost(
      memorialId,
      userId,
      mediaType,
      filename,
      contentType,
      uuid
    );

    mediaLogger.info(
      {
        action: 'presigned_url_generated',
        memorialId,
        userId,
        mediaType,
        s3Key: presignedData.key,
      },
      'Presigned URL generated successfully'
    );

    const duration = Date.now() - startTime;
    mediaLogger.info(
      {
        action: 'media_upload_success',
        memorialId,
        userId,
        mediaType,
        duration,
      },
      `Media upload URL generated in ${duration}ms`
    );

    const response = NextResponse.json({
      url: presignedData.url,
      fields: presignedData.fields,
      key: presignedData.key,
      uuid: uuid,
    });

    return setCorsHeaders(response, origin);
  } catch (error) {
    const duration = Date.now() - startTime;

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/media/upload',
      action: 'media_upload_failed',
      origin,
      duration,
    });

    mediaLogger.error(
      {
        action: 'media_upload_error',
        duration,
        origin,
        err: error,
      },
      'Media upload request failed'
    );

    const response = NextResponse.json(
      { error: 'Failed to generate upload URL' },
      { status: 500 }
    );

    return setCorsHeaders(response, origin);
  }
}

export async function OPTIONS(request: NextRequest) {
  const origin = request.headers.get('origin');

  mediaLogger.debug(
    {
      action: 'cors_preflight',
      origin,
      allowed: validateOrigin(origin),
    },
    'CORS preflight request'
  );

  const response = new NextResponse(null, { status: 200 });
  return setCorsHeaders(response, origin);
}
