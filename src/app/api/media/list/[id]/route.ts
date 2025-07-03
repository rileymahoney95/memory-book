import { NextRequest, NextResponse } from 'next/server';
import { requireAuthentication, createAuthErrorResponse } from '@/lib/auth-utils';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import {
  getMediaWithSocialQuerySchema,
  mediaRouteParamsSchema,
  validateRouteParams,
  handleValidationError,
  type GetMediaWithSocialQuery,
  type MediaRouteParams,
} from '@/lib/validation/social-schemas';
import {
  checkMemorialAccess,
  createAccessDeniedResponse,
} from '@/lib/permissions/memorial-access';
import {
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now();

  try {
    logApiRequest('GET', '/api/media/list/[id]');

    // Validate route parameters
    const validatedParams = await validateRouteParams(
      params,
      mediaRouteParamsSchema
    ) as MediaRouteParams;
    const { id: memorialId } = validatedParams;

    // Parse and validate query parameters
    const searchParams = request.nextUrl.searchParams;
    const queryValidation = getMediaWithSocialQuerySchema.safeParse({
      includeSocial: searchParams.get('includeSocial'),
      includeRecentComments: searchParams.get('includeRecentComments'),
      includeRecentLikes: searchParams.get('includeRecentLikes'),
      limit: searchParams.get('limit'),
      lastKey: searchParams.get('lastKey'),
    });

    if (!queryValidation.success) {
      const errorResponse = handleValidationError(queryValidation.error);
      const duration = Date.now() - startTime;
      logApiResponse('GET', '/api/media/list/[id]', 400, duration);
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const queryParams: GetMediaWithSocialQuery = queryValidation.data;

    // Get session (optional for public memorials)
    const session = await requireAuthentication().catch(() => null);

    // Check memorial access
    const memorialAccess = await checkMemorialAccess(memorialId, session, 'viewer');
    if (!memorialAccess.hasAccess) {
      logSecurityEvent('memorial_access_denied', {
        endpoint: '/api/media/list/[id]',
        method: 'GET',
        userId: session?.user?.id,
        memorialId,
        reason: memorialAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse('GET', '/api/media/list/[id]', 403, duration, session?.user?.id);
      return NextResponse.json(
        createAccessDeniedResponse(memorialAccess.reason),
        { status: 403 }
      );
    }

    const mediaClient = new DynamoMediaClient();

    // Choose between social-enhanced or regular media list based on query params
    if (queryParams.includeSocial) {
      // Use enhanced method with social data
      const response = await mediaClient.getMediaWithSocialCounts({
        memorialId,
        userId: session?.user?.id,
        includeRecentComments: queryParams.includeRecentComments,
        includeRecentLikes: queryParams.includeRecentLikes,
        limit: queryParams.limit,
        lastEvaluatedKey: queryParams.lastKey,
      });

      const duration = Date.now() - startTime;
      logApiResponse('GET', '/api/media/list/[id]', 200, duration, session?.user?.id);

      return NextResponse.json({
        items: response.media,
        lastKey: response.lastEvaluatedKey,
        totalCount: response.totalCount,
        socialSummary: response.socialSummary,
        includeSocial: true,
        timestamp: new Date().toISOString(),
      });
    } else {
      // Use regular method for backward compatibility
      const response = await mediaClient.getMediaByMemorial(
        memorialId,
        queryParams.limit,
        queryParams.lastKey
      );

      const duration = Date.now() - startTime;
      logApiResponse('GET', '/api/media/list/[id]', 200, duration, session?.user?.id);

      return NextResponse.json({
        items: response.items,
        lastKey: response.lastKey,
        includeSocial: false,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors (if memorial is private)
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse('GET', '/api/media/list/[id]', 401, duration);
      return createAuthErrorResponse();
    }

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/media/list/[id]',
      method: 'GET',
      action: 'get_media_list_failed',
    });

    logApiResponse('GET', '/api/media/list/[id]', 500, duration);

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to fetch media items. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
