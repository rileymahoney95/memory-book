import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const memorialId = uuidv4();

    const memorial = {
      PK: `MEMORIAL#${memorialId}`,
      SK: `METADATA#${memorialId}`,
      id: memorialId,
      ...body,
      createdAt: new Date().toISOString(),
      isPublic: false,
      type: 'memorial',
    };

    const dynamo = new DynamoMemorialsClient();
    await dynamo.createMemorial(memorial);

    return NextResponse.json({ memorialId }, { status: 201 });
  } catch (error) {
    console.error('Error creating memorial:', error);
    return NextResponse.json(
      { error: 'Failed to create memorial' },
      { status: 500 }
    );
  }
}
