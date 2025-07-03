import { NextRequest, NextResponse } from 'next/server';
import {
  requireAuthentication,
  createAuthErrorResponse,
} from '@/lib/auth-utils';
import { DynamoCommentsClient } from '@/lib/dynamo/comments-client';
import {
  createCommentSchema,
  getCommentsQuerySchema,
  commentRouteParamsSchema,
  handleValidationError,
  validateRouteParams,
  type CreateCommentInput,
  type GetCommentsQuery,
  type CommentRouteParams,
} from '@/lib/validation/social-schemas';
import {
  checkMemorialAccess,
  checkCommentPermissions,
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
 * Create a new comment
 * POST /api/comments/[memorialId]/[mediaId]
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ memorialId: string; mediaId: string }> }
) {
  const startTime = Date.now();

  try {
    logApiRequest('POST', '/api/comments/[memorialId]/[mediaId]');

    // Validate and authenticate user
    const session = await requireAuthentication();

    // Validate route parameters
    const validatedParams = (await validateRouteParams(
      params,
      commentRouteParamsSchema
    )) as CommentRouteParams;
    const { memorialId, mediaId } = validatedParams;

    // Parse and validate request body
    const rawBody = await request.json();
    const validationResult = createCommentSchema.safeParse(rawBody);

    if (!validationResult.success) {
      logSecurityEvent('validation_failure', {
        endpoint: '/api/comments/[memorialId]/[mediaId]',
        method: 'POST',
        userId: session.user.id,
        errorCount: validationResult.error.errors.length,
      });

      const errorResponse = handleValidationError(validationResult.error);
      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/comments/[memorialId]/[mediaId]',
        400,
        duration,
        session.user.id
      );
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validatedData: CreateCommentInput = validationResult.data;

    // Check rate limiting
    const rateLimitCheck = checkRateLimit(session.user.id, 'comment');
    if (!rateLimitCheck.allowed) {
      logSecurityEvent('rate_limit_exceeded', {
        endpoint: '/api/comments/[memorialId]/[mediaId]',
        method: 'POST',
        userId: session.user.id,
        action: 'comment',
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/comments/[memorialId]/[mediaId]',
        429,
        duration,
        session.user.id
      );
      return NextResponse.json(
        createRateLimitResponse(rateLimitCheck.resetTime!, 'comment'),
        { status: 429 }
      );
    }

    // Validate media access
    const mediaAccess = await validateMediaAccess(memorialId, mediaId, session);
    if (!mediaAccess.hasAccess) {
      logSecurityEvent('media_access_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]',
        method: 'POST',
        userId: session.user.id,
        memorialId,
        mediaId,
        reason: mediaAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/comments/[memorialId]/[mediaId]',
        403,
        duration,
        session.user.id
      );
      return NextResponse.json(createAccessDeniedResponse(mediaAccess.reason), {
        status: 403,
      });
    }

    // Check comment permissions
    const commentPermissions = await checkCommentPermissions(
      memorialId,
      mediaId,
      null,
      session,
      'create'
    );

    if (!commentPermissions.canCreate) {
      logSecurityEvent('comment_permission_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]',
        method: 'POST',
        userId: session.user.id,
        memorialId,
        mediaId,
        action: 'create',
        reason: commentPermissions.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/comments/[memorialId]/[mediaId]',
        403,
        duration,
        session.user.id
      );
      return NextResponse.json(
        createAccessDeniedResponse(commentPermissions.reason),
        { status: 403 }
      );
    }

    // Create comment
    const commentsClient = new DynamoCommentsClient();
    const comment = await commentsClient.createComment({
      memorialId,
      mediaId,
      content: validatedData.content,
      userId: session.user.id,
      userFirstName: session.user.name?.split(' ')[0] || 'Anonymous',
      userLastName: session.user.name?.split(' ').slice(1).join(' ') || '',
      userEmail: session.user.email || '',
    });

    const duration = Date.now() - startTime;
    logApiResponse(
      'POST',
      '/api/comments/[memorialId]/[mediaId]',
      201,
      duration,
      session.user.id
    );

    return NextResponse.json(
      {
        comment,
        message: 'Comment created successfully',
        timestamp: new Date().toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse(
        'POST',
        '/api/comments/[memorialId]/[mediaId]',
        401,
        duration
      );
      return createAuthErrorResponse();
    }

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/comments/[memorialId]/[mediaId]',
      method: 'POST',
      action: 'create_comment_failed',
    });

    logApiResponse(
      'POST',
      '/api/comments/[memorialId]/[mediaId]',
      500,
      duration
    );

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to create comment. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

/**
 * Get comments for a media item
 * GET /api/comments/[memorialId]/[mediaId]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ memorialId: string; mediaId: string }> }
) {
  const startTime = Date.now();

  try {
    logApiRequest('GET', '/api/comments/[memorialId]/[mediaId]');

    // Validate route parameters
    const validatedParams = (await validateRouteParams(
      params,
      commentRouteParamsSchema
    )) as CommentRouteParams;
    const { memorialId, mediaId } = validatedParams;

    // Parse and validate query parameters
    const searchParams = request.nextUrl.searchParams;
    const queryData = {
      limit: searchParams.get('limit'),
      lastKey: searchParams.get('lastKey') || undefined, // Convert null to undefined
      sortOrder: searchParams.get('sortOrder'),
    };

    const queryValidation = getCommentsQuerySchema.safeParse(queryData);

    if (!queryValidation.success) {
      const errorResponse = handleValidationError(queryValidation.error);
      const duration = Date.now() - startTime;
      logApiResponse(
        'GET',
        '/api/comments/[memorialId]/[mediaId]',
        400,
        duration
      );
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const queryParams: GetCommentsQuery = queryValidation.data;

    // Get session (optional for public memorials)
    const session = await requireAuthentication().catch(() => null);

    // Validate media access
    const mediaAccess = await validateMediaAccess(memorialId, mediaId, session);
    if (!mediaAccess.hasAccess) {
      logSecurityEvent('media_access_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]',
        method: 'GET',
        userId: session?.user?.id,
        memorialId,
        mediaId,
        reason: mediaAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'GET',
        '/api/comments/[memorialId]/[mediaId]',
        403,
        duration,
        session?.user?.id
      );
      return NextResponse.json(createAccessDeniedResponse(mediaAccess.reason), {
        status: 403,
      });
    }

    // Check comment read permissions
    const commentPermissions = await checkCommentPermissions(
      memorialId,
      mediaId,
      null,
      session,
      'read'
    );

    if (!commentPermissions.canRead) {
      logSecurityEvent('comment_permission_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]',
        method: 'GET',
        userId: session?.user?.id,
        memorialId,
        mediaId,
        action: 'read',
        reason: commentPermissions.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'GET',
        '/api/comments/[memorialId]/[mediaId]',
        403,
        duration,
        session?.user?.id
      );
      return NextResponse.json(
        createAccessDeniedResponse(commentPermissions.reason),
        { status: 403 }
      );
    }

    // Get comments
    const commentsClient = new DynamoCommentsClient();
    const result = await commentsClient.getCommentsByMedia({
      memorialId,
      mediaId,
      limit: queryParams.limit,
      lastEvaluatedKey: queryParams.lastKey,
      sortOrder: queryParams.sortOrder,
    });

    const duration = Date.now() - startTime;
    logApiResponse(
      'GET',
      '/api/comments/[memorialId]/[mediaId]',
      200,
      duration,
      session?.user?.id
    );

    return NextResponse.json({
      comments: result.comments,
      lastEvaluatedKey: result.lastEvaluatedKey,
      totalCount: result.totalCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const duration = Date.now() - startTime;

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/comments/[memorialId]/[mediaId]',
      method: 'GET',
      action: 'get_comments_failed',
    });

    logApiResponse(
      'GET',
      '/api/comments/[memorialId]/[mediaId]',
      500,
      duration
    );

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to fetch comments. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
