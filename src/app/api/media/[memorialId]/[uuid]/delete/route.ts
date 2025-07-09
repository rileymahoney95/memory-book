import { NextRequest, NextResponse } from 'next/server';
import { requireAuthentication } from '@/lib/auth-utils-server';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import { checkMemorialAccess } from '@/lib/permissions/memorial-access';
import { 
  checkMediaPermissions, 
  validateMediaRecord, 
  createMediaPermissionError,
  type PermissionCheckContext 
} from '@/lib/permissions/media-permissions';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ memorialId: string; uuid: string }> }
) {
  try {
    const resolvedParams = await params;
    const { memorialId, uuid } = resolvedParams;

    // Verify authentication
    const session = await requireAuthentication();

    // Initialize clients
    const memorialsClient = new DynamoMemorialsClient();
    const mediaClient = new DynamoMediaClient();

    // Verify memorial exists and get access level
    const memorialAccess = await checkMemorialAccess(memorialId, session, 'contributor');
    
    if (!memorialAccess.hasAccess || !memorialAccess.memorial) {
      return NextResponse.json(
        { error: 'Memorial not found or access denied' },
        { status: memorialAccess.memorial ? 403 : 404 }
      );
    }

    // Get media record
    const mediaRecord = await mediaClient.getMedia(memorialId, uuid);
    
    // Validate media record exists and is not deleted
    const mediaValidation = validateMediaRecord(mediaRecord);
    if (!mediaValidation.valid) {
      return NextResponse.json(
        { error: mediaValidation.reason },
        { status: mediaValidation.reason === 'Media not found' ? 404 : 410 }
      );
    }

    // Check delete permissions using enhanced permission system
    const permissionContext: PermissionCheckContext = {
      userId: session.user.id,
      media: mediaRecord!,
      memorial: memorialAccess.memorial,
      session,
      action: 'delete'
    };

    const permissionResult = await checkMediaPermissions(permissionContext);
    
    if (!permissionResult.canDelete) {
      return NextResponse.json(
        createMediaPermissionError('delete', permissionResult.reason),
        { status: 403 }
      );
    }

    // Soft delete the media by setting deletedAt timestamp
    await mediaClient.markMediaAsDeleted(memorialId, uuid);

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