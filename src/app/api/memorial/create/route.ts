import { NextResponse } from 'next/server';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { MemorialVisibility } from '@/app/constants/memorial.constants';
import { MemorialStatus } from '@/app/constants/memorial.constants';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const memorialId = crypto.randomUUID();

    const memorial = {
      memorialId,
      firstName: body.firstName || '',
      middleName: body.middleName,
      lastName: body.lastName || '',
      ownerUserId: body.ownerUserId,
      slug: body.slug || body.name?.toLowerCase().replace(/\s+/g, '-') || '',
      createdAt: new Date().toISOString(),
      status: MemorialStatus.ACTIVE,
      visibility: body.visibility || MemorialVisibility.PRIVATE,
      serviceDate: body.serviceDate || null,
      location: body.location || null,
      serviceUrl: body.serviceUrl || null,
      dateOfBirth: body.dateOfBirth || null,
      dateOfDeath: body.dateOfDeath || null,
      shortBio: body.shortBio || null,
      memorialType: body.memorialType || 'virtual',
      paymentInfo: undefined,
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
