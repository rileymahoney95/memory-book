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
import { mediaUpdateSchema, handleMediaValidationError } from '@/lib/validation/media-schemas';
import { z } from 'zod';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ memorialId: string; uuid: string }> }
) {
  try {
    const resolvedParams = await params;
    const { memorialId, uuid } = resolvedParams;

    // Verify authentication
    const session = await requireAuthentication();
    
    // Parse and validate request body
    const body = await request.json();
    const validatedData = mediaUpdateSchema.parse(body);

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

    // Check edit permissions using enhanced permission system
    const permissionContext: PermissionCheckContext = {
      userId: session.user.id,
      media: mediaRecord!,
      memorial: memorialAccess.memorial,
      session,
      action: 'edit'
    };

    const permissionResult = await checkMediaPermissions(permissionContext);
    
    if (!permissionResult.canEdit) {
      return NextResponse.json(
        createMediaPermissionError('edit', permissionResult.reason),
        { status: 403 }
      );
    }

    // Update media record using the client method
    const updatedMedia = await mediaClient.updateMedia(
      memorialId,
      uuid,
      validatedData,
      session.user.id
    );

    return NextResponse.json({
      success: true,
      media: updatedMedia,
      message: 'Media updated successfully',
      permissions: {
        ownershipType: permissionResult.ownershipType,
        timeRemaining: permissionResult.timeRemaining,
        canEdit: permissionResult.canEdit,
        canDelete: permissionResult.canDelete
      }
    });

  } catch (error) {
    console.error('Error updating media:', error);

    // Handle validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        handleMediaValidationError(error),
        { status: 400 }
      );
    }

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to update media' },
      { status: 500 }
    );
  }
}