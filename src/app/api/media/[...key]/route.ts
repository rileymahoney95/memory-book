import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { S3MediaStorage } from '@/lib/s3/s3-client';

// Cache presigned URLs for 55 minutes (since they expire in 1 hour)
const CACHE_MAX_AGE = 55 * 60;

export async function GET(
  request: NextRequest,
  { params }: { params: { key: string[] } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { key } = await params;
    // Ensure params.key is an array and join it
    const keySegments = Array.isArray(key) ? key : [key];
    const s3Key = keySegments.join('/');

    // Get presigned URL
    const s3Storage = new S3MediaStorage();
    const url = await s3Storage.getPresignedUrl(s3Key);

    // Return redirect with caching headers
    return new NextResponse(null, {
      status: 307, // Temporary redirect
      headers: {
        Location: url,
        'Cache-Control': `private, max-age=${CACHE_MAX_AGE}`,
        // Prevent browsers from replacing the URL in address bar
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch (error) {
    console.error('Media fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch media' },
      { status: 500 }
    );
  }
}

// Add OPTIONS handler for CORS if needed
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}
