import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { S3MediaStorage } from '@/lib/s3/s3-client';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const memorialId = resolvedParams.id;
    const body = await request.json();
    const { photoKey, isMainPhoto = true, coverIndex = 0 } = body;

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
    }

    return NextResponse.json({ photoUrl });
  } catch (error) {
    console.error('Memorial photo update error:', error);
    return NextResponse.json(
      { error: 'Failed to update memorial photo' },
      { status: 500 }
    );
  }
}
