import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import { ALLOWED_MIME_TYPES } from '@/lib/s3/types';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      memorialId,
      filename,
      contentType,
      isMainPhoto = true,
      coverIndex = 0,
    } = body;

    // Validate content type
    if (!ALLOWED_MIME_TYPES.image.includes(contentType)) {
      return NextResponse.json(
        {
          error: `Invalid content type ${contentType}`,
        },
        { status: 400 }
      );
    }

    const s3Client = new S3MediaStorage();
    const result = await s3Client.createMemorialPhotoUpload(
      memorialId,
      session.user.id,
      filename,
      contentType,
      isMainPhoto,
      coverIndex
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('Memorial photo upload error:', error);
    return NextResponse.json(
      { error: 'Failed to generate upload URL' },
      { status: 500 }
    );
  }
}
