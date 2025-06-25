import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ memorialId: string; mediaId: string }> }
) {
  try {
    const resolvedParams = await params;
    const { memorialId, mediaId } = resolvedParams;

    // Verify authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify memorial ownership
    const memorialsClient = new DynamoMemorialsClient();
    const memorial = await memorialsClient.getMemorial(memorialId);

    if (!memorial) {
      return NextResponse.json({ error: 'Memorial not found' }, { status: 404 });
    }

    if (memorial.ownerUserId !== session.user.id) {
      console.warn('Unauthorized media deletion attempt', {
        endpoint: '/api/media/[memorialId]/[mediaId]/delete',
        memorialId,
        mediaId,
        userId: session.user.id,
        actualOwner: memorial.ownerUserId,
      });
      
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have permission to delete media from this memorial' },
        { status: 403 }
      );
    }

    // Check if media exists
    const mediaClient = new DynamoMediaClient();
    const mediaRecord = await mediaClient.getMedia(memorialId, mediaId);
    
    if (!mediaRecord) {
      return NextResponse.json({ error: 'Media not found' }, { status: 404 });
    }

    // Check if media is already deleted (either by deletedAt field or status)
    if (mediaRecord.deletedAt || mediaRecord.status === 'deleted') {
      return NextResponse.json({ error: 'Media already deleted' }, { status: 410 });
    }

    // Soft delete the media by setting deletedAt timestamp
    await mediaClient.markMediaAsDeleted(memorialId, mediaId);

    return NextResponse.json({ 
      success: true, 
      message: 'Media deleted successfully' 
    });

  } catch (error) {
    console.error('Error deleting media:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}