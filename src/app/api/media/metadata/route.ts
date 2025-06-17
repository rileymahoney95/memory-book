import { NextRequest, NextResponse } from 'next/server';
import { getServerSession, Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import {
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

export async function POST(request: NextRequest) {
  let session: Session | null = null;
  try {
    session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      memorialId,
      key,
      mediaType,
      contentType,
      fileSize,
      caption,
      contributorFirstName,
      contributorLastName,
    } = body;

    const dynamo = new DynamoMediaClient();
    const record = await dynamo.createMediaRecord({
      memorialId,
      userId: session.user.id,
      filename: key.split('/').pop() || '',
      mediaType,
      contentType,
      fileSize,
      s3Key: key,
      caption,
      contributorFirstName,
      contributorLastName,
    });

    return NextResponse.json(record);
  } catch (error) {
    logError(error as Error, {
      endpoint: '/api/media/metadata',
      userId: session?.user?.id,
    });

    return NextResponse.json(
      { error: 'Failed to create metadata record' },
      { status: 500 }
    );
  }
}
