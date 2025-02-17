import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { DynamoMediaMetadata } from '@/lib/dynamo/dynamo-client';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { memorialId, key, mediaType, contentType, fileSize } = body;

    const dynamo = new DynamoMediaMetadata();
    const record = await dynamo.createMediaRecord({
      memorialId,
      userId: session.user.email,
      filename: key.split('/').pop() || '',
      mediaType,
      contentType,
      fileSize,
      s3Key: key,
    });

    return NextResponse.json(record);
  } catch (error) {
    console.error('Metadata creation error:', error);
    return NextResponse.json(
      { error: 'Failed to create metadata record' },
      { status: 500 }
    );
  }
}
