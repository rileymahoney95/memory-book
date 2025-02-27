import { NextResponse } from 'next/server';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const memorialId = crypto.randomUUID();

    const memorial = {
      memorialId,
      name: body.name || '',
      ownerUserId: body.ownerUserId,
      slug: body.slug || body.name?.toLowerCase().replace(/\s+/g, '-') || '',
      createdAt: new Date().toISOString(),
      status: 'active',
      visibility: 'private',
      serviceDate: body.serviceDate || null,
      location: body.location || null,
      serviceUrl: body.serviceUrl || null,
      dateOfBirth: body.dateOfBirth || null,
      dateOfDeath: body.dateOfDeath || null,
      shortBio: body.shortBio || null,
      memorialType: body.memorialType || 'virtual',
      paymentInfo: null,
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
