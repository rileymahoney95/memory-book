import { NextRequest, NextResponse } from 'next/server';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const firstName = searchParams.get('firstName') || '';
    const lastName = searchParams.get('lastName') || '';

    // Basic validation
    if (!firstName && !lastName) {
      return NextResponse.json(
        { error: 'Please provide at least a first or last name' },
        { status: 400 }
      );
    }

    const memorialsClient = new DynamoMemorialsClient();
    const memorials = await memorialsClient.searchMemorials(
      firstName,
      lastName
    ).catch(error => {
      console.error('DynamoDB search error:', error);
      throw new Error(`Database search failed: ${error.message}`);
    });

    // No need to filter again since we're already filtering in the DynamoDB query
    return NextResponse.json({ memorials });
  } catch (error: any) {
    console.error('Error searching memorials:', error);
    return NextResponse.json(
      { error: `Failed to search memorials: ${error.message}` },
      { status: 500 }
    );
  }
}
