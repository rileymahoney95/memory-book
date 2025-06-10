import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const memorialId = resolvedParams.id;
    const searchParams = request.nextUrl.searchParams;
    const lastKeyParam = searchParams.get('lastKey');
    const limit = parseInt(searchParams.get('limit') || '10');

    let lastKey;
    if (lastKeyParam) {
      try {
        lastKey = JSON.parse(lastKeyParam);
      } catch (e) {
        console.error('Error parsing lastKey:', e);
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
    console.error('Error fetching media items:', error);
    return NextResponse.json(
      { error: 'Failed to fetch media items' },
      { status: 500 }
    );
  }
}
