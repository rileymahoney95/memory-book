import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import {
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let memorialId: string | undefined;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    memorialId = resolvedParams.id;
    const searchParams = request.nextUrl.searchParams;
    const lastKeyParam = searchParams.get('lastKey');
    const limit = parseInt(searchParams.get('limit') || '10');

    let lastKey;
    if (
      lastKeyParam &&
      lastKeyParam !== 'undefined' &&
      lastKeyParam !== 'null'
    ) {
      try {
        lastKey = JSON.parse(lastKeyParam);
      } catch (e) {
        logError(e as Error, {
          endpoint: '/api/media/list/[id]',
          memorialId,
          lastKeyParam,
        });
        // Set lastKey to undefined if parsing fails
        lastKey = undefined;
      }
    }

    const dynamoClient = new DynamoMediaClient();
    const response = await dynamoClient.getMediaByMemorial(
      memorialId,
      limit,
      lastKey
    );

    return NextResponse.json({
      items: response.items,
      lastKey: response.lastKey,
    });
  } catch (error) {
    logError(error as Error, {
      endpoint: '/api/media/list/[id]',
      memorialId,
    });
    return NextResponse.json(
      { error: 'Failed to fetch media items' },
      { status: 500 }
    );
  }
}
