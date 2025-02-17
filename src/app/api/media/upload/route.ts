import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { S3Client } from '@aws-sdk/client-s3';
import { MediaType, ALLOWED_MIME_TYPES } from '@/lib/s3/types';

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
});

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      memorialId,
      filename,
      contentType,
      mediaType,
      fileSize,
      timestamp,
    } = body;

    // Validate content type
    if (!ALLOWED_MIME_TYPES[mediaType as MediaType].includes(contentType)) {
      return NextResponse.json(
        { error: 'Invalid content type' },
        { status: 400 }
      );
    }

    const key = `${memorialId}/${mediaType}/${timestamp}-${filename}`;

    const { url, fields } = await createPresignedPost(s3Client, {
      Bucket: process.env.S3_BUCKET_NAME!,
      Key: key,
      Conditions: [
        ['content-length-range', 0, fileSize],
        ['eq', '$Content-Type', contentType],
        ['starts-with', '$key', `${memorialId}/`],
      ],
      Fields: {
        'Content-Type': contentType,
        success_action_status: '201',
      },
      Expires: 600, // 10 minutes
    });

    return NextResponse.json({ url, fields, key });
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
