import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import { urlCache } from '@/lib/s3/url-cache';
import { GetObjectCommand } from '@aws-sdk/client-s3';

// Cache presigned URLs for 1 hour and 50 minutes (since they expire in 2 hours)
const CACHE_MAX_AGE = 110 * 60;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  try {
    const resolvedParams = await params;
    const { key } = resolvedParams;
    // Ensure params.key is an array and join it
    const keySegments = Array.isArray(key) ? key : [key];
    const s3Key = keySegments.join('/');

    console.log(`Processing request for S3 key: ${s3Key}`);

    // For memorial photos and public content, allow without authentication
    // For private media in memorials, we might want authentication later
    const isMemorialPhoto =
      s3Key.includes('/profile/') || s3Key.includes('/covers/');
    const isMemorialContent = s3Key.startsWith('memorials/');

    // Require auth for private media uploads, but allow memorial photos to be public
    if (!isMemorialPhoto && !isMemorialContent) {
      const session = await getServerSession(authOptions);
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    // TEMPORARY WORKAROUND: Serve content directly instead of presigned URLs
    // TODO: Fix S3 bucket policy to allow presigned URLs, then revert to URL caching

    try {
      const s3Storage = new S3MediaStorage();
      // Get the actual object from S3 using our new method
      const s3Response = await s3Storage.getObjectDirect(s3Key);

      if (!s3Response.Body) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }

      // Convert the stream to buffer
      const chunks: Uint8Array[] = [];
      const reader = s3Response.Body.transformToWebStream().getReader();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }

      const buffer = Buffer.concat(chunks);

      // Return the file with appropriate headers
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': s3Response.ContentType || 'application/octet-stream',
          'Content-Length':
            s3Response.ContentLength?.toString() || buffer.length.toString(),
          'Cache-Control': `public, max-age=${CACHE_MAX_AGE}`,
          ETag: s3Response.ETag || '',
          'Last-Modified': s3Response.LastModified?.toUTCString() || '',
        },
      });
    } catch (s3Error) {
      console.error('S3 Error:', s3Error);
      return NextResponse.json(
        { error: 'Failed to fetch file from S3' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Media fetch error:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      { error: 'Failed to fetch media' },
      { status: 500 }
    );
  }
}

// Add cache management endpoints for debugging/monitoring
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { key } = resolvedParams;
    const keySegments = Array.isArray(key) ? key : [key];
    const s3Key = keySegments.join('/');

    // Check if this is a cache management request
    if (s3Key === '_cache/clear') {
      urlCache.clearAll();
      return NextResponse.json({ message: 'Cache cleared successfully' });
    }

    if (s3Key === '_cache/stats') {
      const stats = urlCache.getStats();
      return NextResponse.json(stats);
    }

    // Invalidate specific key
    urlCache.invalidate(s3Key);
    return NextResponse.json({
      message: `Cache invalidated for key: ${s3Key}`,
    });
  } catch (error) {
    console.error('Cache management error:', error);
    return NextResponse.json(
      { error: 'Failed to manage cache' },
      { status: 500 }
    );
  }
}

// Add OPTIONS handler for CORS if needed
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}
