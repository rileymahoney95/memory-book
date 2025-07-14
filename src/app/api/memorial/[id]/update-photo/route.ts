import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import {
  memorialLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now();

  try {
    logApiRequest('POST', '/api/memorial/[id]/update-photo');

    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      logSecurityEvent('memorial_photo_update_unauthorized', {
        endpoint: '/api/memorial/[id]/update-photo',
        hasSession: !!session,
        hasUserId: !!session?.user?.id,
      });

      const duration = Date.now() - startTime;
      logApiResponse('POST', '/api/memorial/[id]/update-photo', 401, duration);

      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const memorialId = resolvedParams.id;
    const body = await request.json();
    const { photoKey, isMainPhoto = true, coverIndex = 0 } = body;

    memorialLogger.info(
      {
        action: 'memorial_photo_update_request',
        memorialId,
        userId: session.user.id,
        photoKey: photoKey?.substring(0, 50), // Truncate for security
        isMainPhoto,
        coverIndex,
      },
      'Memorial photo update request received'
    );

    // Get S3 signed URL for the uploaded photo
    const s3Client = new S3MediaStorage();
    const photoUrl = await s3Client.getSignedDownloadUrl(
      photoKey,
      3600 * 24 * 7
    ); // 1 week expiry

    // Update the memorial in DynamoDB
    const dynamo = new DynamoMemorialsClient();

    if (isMainPhoto) {
      await dynamo.updateMemorial(memorialId, {
        memorialPhoto: photoUrl,
        memorialPhotoKey: photoKey, // Store the key for future reference
      });

      memorialLogger.info(
        {
          action: 'memorial_main_photo_updated',
          memorialId,
          userId: session.user.id,
          photoKey: photoKey?.substring(0, 50),
        },
        'Memorial main photo updated successfully'
      );
    } else {
      // Get current memorial to access existing cover photos
      const memorial = await dynamo.getMemorial(memorialId);

      // Initialize or update the cover photos array
      const coverPhotos = memorial?.coverPhotos || [];
      const coverPhotoKeys = memorial?.coverPhotoKeys || [];

      // Update or add the cover photo at the specified index
      while (coverPhotos.length <= coverIndex) {
        coverPhotos.push('');
        coverPhotoKeys.push('');
      }

      coverPhotos[coverIndex] = photoUrl;
      coverPhotoKeys[coverIndex] = photoKey;

      await dynamo.updateMemorial(memorialId, {
        coverPhotos,
        coverPhotoKeys,
      });

      memorialLogger.info(
        {
          action: 'memorial_cover_photo_updated',
          memorialId,
          userId: session.user.id,
          coverIndex,
          photoKey: photoKey?.substring(0, 50),
          totalCoverPhotos: coverPhotos.length,
        },
        `Memorial cover photo ${coverIndex + 1} updated successfully`
      );
    }

    const duration = Date.now() - startTime;
    logApiResponse(
      'POST',
      '/api/memorial/[id]/update-photo',
      200,
      duration,
      session.user.id
    );

    return NextResponse.json({
      photoUrl,
      message: 'Memorial photo updated successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const duration = Date.now() - startTime;

    logError(error as Error, {
      endpoint: '/api/memorial/[id]/update-photo',
      action: 'memorial_photo_update_failed',
    });

    memorialLogger.error(
      {
        action: 'memorial_photo_update_error',
        err: error,
      },
      'Memorial photo update failed with error'
    );

    logApiResponse('POST', '/api/memorial/[id]/update-photo', 500, duration);

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to update memorial photo. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
