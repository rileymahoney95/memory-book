import { NextRequest, NextResponse } from 'next/server';
import { requireAuthentication, createAuthErrorResponse } from '@/lib/auth-utils';
import { DynamoLikesClient } from '@/lib/dynamo/likes-client';
import {
  likeRouteParamsSchema,
  validateRouteParams,
  type LikeRouteParams,
} from '@/lib/validation/social-schemas';
import {
  checkMemorialAccess,
  checkRateLimit,
  validateMediaAccess,
  createAccessDeniedResponse,
  createRateLimitResponse,
} from '@/lib/permissions/memorial-access';
import {
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

/**
 * Toggle like for a media item
 * POST /api/likes/[memorialId]/[mediaId]/toggle
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ memorialId: string; mediaId: string }> }
) {
  const startTime = Date.now();

  try {
    logApiRequest('POST', '/api/likes/[memorialId]/[mediaId]/toggle');

    // Validate and authenticate user
    const session = await requireAuthentication();

    // Validate route parameters
    const validatedParams = await validateRouteParams(
      params,
      likeRouteParamsSchema
    ) as LikeRouteParams;
    const { memorialId, mediaId } = validatedParams;

    // Check rate limiting
    const rateLimitCheck = checkRateLimit(session.user.id, 'like');
    if (!rateLimitCheck.allowed) {
      logSecurityEvent('rate_limit_exceeded', {
        endpoint: '/api/likes/[memorialId]/[mediaId]/toggle',
        method: 'POST',
        userId: session.user.id,
        action: 'like',
      });

      const duration = Date.now() - startTime;
      logApiResponse('POST', '/api/likes/[memorialId]/[mediaId]/toggle', 429, duration, session.user.id);
      return NextResponse.json(
        createRateLimitResponse(rateLimitCheck.resetTime!, 'like'),
        { status: 429 }
      );
    }

    // Validate media access
    const mediaAccess = await validateMediaAccess(memorialId, mediaId, session);
    if (!mediaAccess.hasAccess) {
      logSecurityEvent('media_access_denied', {
        endpoint: '/api/likes/[memorialId]/[mediaId]/toggle',
        method: 'POST',
        userId: session.user.id,
        memorialId,
        mediaId,
        reason: mediaAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse('POST', '/api/likes/[memorialId]/[mediaId]/toggle', 403, duration, session.user.id);
      return NextResponse.json(
        createAccessDeniedResponse(mediaAccess.reason),
        { status: 403 }
      );
    }

    // Check memorial access (contributors can like)
    const memorialAccess = await checkMemorialAccess(memorialId, session, 'contributor');
    if (!memorialAccess.hasAccess) {
      logSecurityEvent('memorial_access_denied', {
        endpoint: '/api/likes/[memorialId]/[mediaId]/toggle',
        method: 'POST',
        userId: session.user.id,
        memorialId,
        mediaId,
        reason: memorialAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse('POST', '/api/likes/[memorialId]/[mediaId]/toggle', 403, duration, session.user.id);
      return NextResponse.json(
        createAccessDeniedResponse(memorialAccess.reason),
        { status: 403 }
      );
    }

    // Toggle like
    const likesClient = new DynamoLikesClient();
    const result = await likesClient.toggleLike({
      memorialId,
      mediaId,
      userId: session.user.id,
      userFirstName: session.user.name?.split(' ')[0] || 'Anonymous',
      userLastName: session.user.name?.split(' ').slice(1).join(' ') || '',
      userEmail: session.user.email || '',
    });

    const duration = Date.now() - startTime;
    logApiResponse('POST', '/api/likes/[memorialId]/[mediaId]/toggle', 200, duration, session.user.id);

    return NextResponse.json(
      {
        isLiked: result.isLiked,
        newCount: result.newCount,
        action: result.isLiked ? 'liked' : 'unliked',
        message: `Successfully ${result.isLiked ? 'liked' : 'unliked'} media`,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse('POST', '/api/likes/[memorialId]/[mediaId]/toggle', 401, duration);
      return createAuthErrorResponse();
    }

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/likes/[memorialId]/[mediaId]/toggle',
      method: 'POST',
      action: 'toggle_like_failed',
    });

    logApiResponse('POST', '/api/likes/[memorialId]/[mediaId]/toggle', 500, duration);

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to toggle like. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}