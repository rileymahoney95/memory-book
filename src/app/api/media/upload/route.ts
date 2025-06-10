import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import { MediaType, ALLOWED_MIME_TYPES } from '@/lib/s3/types';

const s3Storage = new S3MediaStorage();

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
      mediaType,
      fileSize,
      userId, // You'll need to pass this from the frontend
    } = body;

    // Validate content type
    if (!ALLOWED_MIME_TYPES[mediaType as MediaType].includes(contentType)) {
      return NextResponse.json(
        { error: 'Invalid content type' },
        { status: 400 }
      );
    }

    const result = await s3Storage.createUploadPresignedPost(
      memorialId,
      userId || session.user.id, // Use session user id as fallback
      mediaType as MediaType,
      filename,
      contentType
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: 'Failed to generate upload URL' },
      { status: 500 }
    );
  }
}

// Uncomment and modify the OPTIONS handler
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}
