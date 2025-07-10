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

export async function GET(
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
    const memorialAccess = await checkMemorialAccess(memorialId, session, 'viewer');
    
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

    // Validate this is a text media type
    if (mediaRecord!.mediaType !== 'text') {
      return NextResponse.json(
        { error: 'Media is not of type text' },
        { status: 400 }
      );
    }

    // Check view permissions
    const permissionContext: PermissionCheckContext = {
      userId: session.user.id,
      media: mediaRecord!,
      memorial: memorialAccess.memorial,
      session,
      action: 'view'
    };

    const permissionResult = await checkMediaPermissions(permissionContext);
    
    if (!permissionResult.canView) {
      return NextResponse.json(
        createMediaPermissionError('view', permissionResult.reason),
        { status: 403 }
      );
    }

    // Get text content from DynamoDB
    const textContentData = await mediaClient.getTextContentFromDB(memorialId, uuid);

    // Return content with metadata and caching headers
    return NextResponse.json({
      success: true,
      data: {
        textContent: textContentData.textContent,
        lastEditedAt: textContentData.lastEditedAt,
        lastEditedBy: textContentData.lastEditedBy,
        wordCount: textContentData.wordCount,
        characterCount: textContentData.characterCount,
        editCount: textContentData.editCount,
        memorialId,
        uuid,
      },
      permissions: {
        canEdit: permissionResult.canEdit,
        canDelete: permissionResult.canDelete,
        canView: permissionResult.canView,
      }
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate', // Disable browser caching
        'Content-Type': 'application/json',
      },
    });

  } catch (error) {
    console.error('Error retrieving text content:', error);

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    // Handle media type errors
    if (error instanceof Error && error.message === 'Media record is not of type text') {
      return NextResponse.json(
        { error: 'Invalid media type', message: 'This endpoint is only for text content' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to retrieve text content' },
      { status: 500 }
    );
  }
}