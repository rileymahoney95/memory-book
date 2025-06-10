import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';

export async function PUT(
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

    // Check if the user owns this memorial
    const dynamo = new DynamoMemorialsClient();
    const memorial = await dynamo.getMemorial(memorialId);

    if (!memorial) {
      return NextResponse.json(
        { error: 'Memorial not found' },
        { status: 404 }
      );
    }

    if (memorial.ownerUserId !== session.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await request.json();

    // Update the memorial
    await dynamo.updateMemorial(memorialId, body);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Memorial update error:', error);
    return NextResponse.json(
      { error: 'Failed to update memorial' },
      { status: 500 }
    );
  }
}
