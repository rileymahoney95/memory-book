import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import { logError } from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Basic admin check - you might want to add proper admin role checking
    const isAdmin = session.user.email === process.env.ADMIN_EMAIL;
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Admin access required' },
        { status: 403 }
      );
    }

    const { memorialId, dryRun = true } = await request.json();

    if (!memorialId) {
      return NextResponse.json(
        { error: 'Memorial ID required' },
        { status: 400 }
      );
    }

    const dynamoClient = new DynamoMediaClient();
    const s3Storage = new S3MediaStorage();

    // Get all media records for the memorial
    const response = await dynamoClient.getMediaByMemorial(memorialId, 1000);
    const mediaRecords = response.items;

    const orphanedRecords: any[] = [];
    const validRecords: any[] = [];

    // Check each record to see if the S3 file exists
    for (const record of mediaRecords) {
      try {
        await s3Storage.getObjectDirect(record.s3Key);
        validRecords.push(record);
      } catch (error: any) {
        if (error?.name === 'NoSuchKey' || error?.Code === 'NoSuchKey') {
          orphanedRecords.push({
            mediaId: record.mediaId,
            s3Key: record.s3Key,
            originalFileName: record.originalFileName,
            uploadedAt: record.uploadedAt,
          });
        } else {
          // Other S3 errors - might be temporary
          console.warn(`S3 error checking ${record.s3Key}:`, error.message);
        }
      }
    }

    if (!dryRun && orphanedRecords.length > 0) {
      // Delete orphaned records from DynamoDB
      for (const orphaned of orphanedRecords) {
        try {
          await dynamoClient.deleteMedia(memorialId, orphaned.mediaId);
        } catch (error) {
          console.error(
            `Failed to delete orphaned record ${orphaned.mediaId}:`,
            error
          );
        }
      }
    }

    return NextResponse.json({
      memorialId,
      totalRecords: mediaRecords.length,
      validRecords: validRecords.length,
      orphanedRecords: orphanedRecords.length,
      orphaned: orphanedRecords,
      dryRun,
      message: dryRun
        ? 'Dry run completed - no records were deleted'
        : `${orphanedRecords.length} orphaned records were deleted`,
    });
  } catch (error) {
    logError(error as Error, {
      endpoint: '/api/admin/media-cleanup',
    });
    return NextResponse.json(
      { error: 'Failed to clean up media' },
      { status: 500 }
    );
  }
}
