import { NextRequest, NextResponse } from 'next/server';
import { requireAuthentication } from '@/lib/auth-utils';
import { DynamoLikesClient } from '@/lib/dynamo/likes-client';
import {
  likeRouteParamsSchema,
  getLikesQuerySchema,
  validateRouteParams,
  handleValidationError,
  type LikeRouteParams,
  type GetLikesQuery,
} from '@/lib/validation/social-schemas';
import {
  validateMediaAccess,
  createAccessDeniedResponse,
} from '@/lib/permissions/memorial-access';
import {
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

/**
 * Get likes data for a media item
 * GET /api/likes/[memorialId]/[mediaId]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ memorialId: string; mediaId: string }> }
) {
  const startTime = Date.now();

  try {
    logApiRequest('GET', '/api/likes/[memorialId]/[mediaId]');

    // Validate route parameters
    const validatedParams = await validateRouteParams(
      params,
      likeRouteParamsSchema
    ) as LikeRouteParams;
    const { memorialId, mediaId } = validatedParams;

    // Parse and validate query parameters
    const searchParams = request.nextUrl.searchParams;
    const queryValidation = getLikesQuerySchema.safeParse({
      includeRecentLikes: searchParams.get('includeRecentLikes'),
      limit: searchParams.get('limit'),
    });

    if (!queryValidation.success) {
      const errorResponse = handleValidationError(queryValidation.error);
      const duration = Date.now() - startTime;
      logApiResponse('GET', '/api/likes/[memorialId]/[mediaId]', 400, duration);
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const queryParams: GetLikesQuery = queryValidation.data;

    // Get session (optional for public memorials)
    const session = await requireAuthentication().catch(() => null);

    // Validate media access
    const mediaAccess = await validateMediaAccess(memorialId, mediaId, session);
    if (!mediaAccess.hasAccess) {
      logSecurityEvent('media_access_denied', {
        endpoint: '/api/likes/[memorialId]/[mediaId]',
        method: 'GET',
        userId: session?.user?.id,
        memorialId,
        mediaId,
        reason: mediaAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse('GET', '/api/likes/[memorialId]/[mediaId]', 403, duration, session?.user?.id);
      return NextResponse.json(
        createAccessDeniedResponse(mediaAccess.reason),
        { status: 403 }
      );
    }

    // Get likes data
    const likesClient = new DynamoLikesClient();
    
    // Get likes count
    const likesCount = await likesClient.getLikesCount({ memorialId, mediaId });
    
    // Check if current user has liked (if authenticated)
    let userHasLiked = false;
    if (session?.user?.id) {
      userHasLiked = await likesClient.hasUserLiked({
        memorialId,
        mediaId,
        userId: session.user.id,
      });
    }

    // Get recent likes if requested
    let recentLikes;
    if (queryParams.includeRecentLikes) {
      const recentLikesResult = await likesClient.getLikesByMedia({
        memorialId,
        mediaId,
        limit: queryParams.limit,
      });
      recentLikes = recentLikesResult.likes;
    }

    const duration = Date.now() - startTime;
    logApiResponse('GET', '/api/likes/[memorialId]/[mediaId]', 200, duration, session?.user?.id);

    return NextResponse.json({
      likesCount,
      userHasLiked,
      ...(recentLikes && { recentLikes }),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const duration = Date.now() - startTime;

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/likes/[memorialId]/[mediaId]',
      method: 'GET',
      action: 'get_likes_failed',
    });

    logApiResponse('GET', '/api/likes/[memorialId]/[mediaId]', 500, duration);

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to fetch likes data. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}