import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const memorialId = await params.id;

    // Check if the user owns this memorial
    const dynamo = new DynamoMemorialsClient();
    const memorial = await dynamo.getMemorial(memorialId);

    if (!memorial || memorial.ownerUserId !== session.user.id) {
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
