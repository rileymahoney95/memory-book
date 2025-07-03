import { NextRequest, NextResponse } from 'next/server';
import {
  requireAuthentication,
  createAuthErrorResponse,
} from '@/lib/auth-utils';
import { DynamoCommentsClient } from '@/lib/dynamo/comments-client';
import {
  updateCommentSchema,
  commentRouteParamsSchema,
  handleValidationError,
  validateRouteParams,
  type UpdateCommentInput,
  type CommentRouteParams,
} from '@/lib/validation/social-schemas';
import {
  checkCommentPermissions,
  validateMediaAccess,
  createAccessDeniedResponse,
  checkEditTimeWindow,
} from '@/lib/permissions/memorial-access';
import {
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

/**
 * Update a comment
 * PUT /api/comments/[memorialId]/[mediaId]/[commentId]
 */
export async function PUT(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ memorialId: string; mediaId: string; commentId: string }>;
  }
) {
  const startTime = Date.now();

  try {
    logApiRequest('PUT', '/api/comments/[memorialId]/[mediaId]/[commentId]');

    // Validate and authenticate user
    const session = await requireAuthentication();

    // Validate route parameters
    const validatedParams = (await validateRouteParams(
      params,
      commentRouteParamsSchema.extend({
        commentId: commentRouteParamsSchema.shape.commentId.unwrap(),
      })
    )) as CommentRouteParams & { commentId: string };
    const { memorialId, mediaId, commentId } = validatedParams;

    // Parse and validate request body
    const rawBody = await request.json();
    const validationResult = updateCommentSchema.safeParse(rawBody);

    if (!validationResult.success) {
      logSecurityEvent('validation_failure', {
        endpoint: '/api/comments/[memorialId]/[mediaId]/[commentId]',
        method: 'PUT',
        userId: session.user.id,
        errorCount: validationResult.error.errors.length,
      });

      const errorResponse = handleValidationError(validationResult.error);
      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        400,
        duration,
        session.user.id
      );
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validatedData: UpdateCommentInput = validationResult.data;

    // Validate media access
    const mediaAccess = await validateMediaAccess(memorialId, mediaId, session);
    if (!mediaAccess.hasAccess) {
      logSecurityEvent('media_access_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]/[commentId]',
        method: 'PUT',
        userId: session.user.id,
        memorialId,
        mediaId,
        commentId,
        reason: mediaAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        403,
        duration,
        session.user.id
      );
      return NextResponse.json(createAccessDeniedResponse(mediaAccess.reason), {
        status: 403,
      });
    }

    // Get the existing comment first to check ownership and edit window
    const commentsClient = new DynamoCommentsClient();
    const existingComment = await commentsClient.getComment(
      memorialId,
      mediaId,
      commentId
    );

    if (!existingComment) {
      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        404,
        duration,
        session.user.id
      );
      return NextResponse.json(
        {
          error: 'Not Found',
          message: 'Comment not found',
          timestamp: new Date().toISOString(),
        },
        { status: 404 }
      );
    }

    // Check comment permissions with the existing comment
    const commentPermissions = await checkCommentPermissions(
      memorialId,
      mediaId,
      commentId,
      session,
      'update',
      existingComment
    );

    if (!commentPermissions.canUpdate) {
      logSecurityEvent('comment_permission_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]/[commentId]',
        method: 'PUT',
        userId: session.user.id,
        memorialId,
        mediaId,
        commentId,
        action: 'update',
        reason: commentPermissions.reason,
        isAuthor: existingComment.userId === session.user.id,
        withinEditWindow: checkEditTimeWindow(existingComment.createdAt),
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        403,
        duration,
        session.user.id
      );
      return NextResponse.json(
        createAccessDeniedResponse(
          commentPermissions.reason ||
            'You can only edit your own comments within 24 hours of creation'
        ),
        { status: 403 }
      );
    }

    // Update comment
    const updatedComment = await commentsClient.updateComment({
      memorialId,
      mediaId,
      commentId,
      content: validatedData.content,
      userId: session.user.id,
      editReason: validatedData.editReason,
    });

    const duration = Date.now() - startTime;
    logApiResponse(
      'PUT',
      '/api/comments/[memorialId]/[mediaId]/[commentId]',
      200,
      duration,
      session.user.id
    );

    return NextResponse.json(
      {
        comment: updatedComment,
        message: 'Comment updated successfully',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse(
        'PUT',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        401,
        duration
      );
      return createAuthErrorResponse();
    }

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/comments/[memorialId]/[mediaId]/[commentId]',
      method: 'PUT',
      action: 'update_comment_failed',
    });

    logApiResponse(
      'PUT',
      '/api/comments/[memorialId]/[mediaId]/[commentId]',
      500,
      duration
    );

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to update comment. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

/**
 * Delete a comment
 * DELETE /api/comments/[memorialId]/[mediaId]/[commentId]
 */
export async function DELETE(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ memorialId: string; mediaId: string; commentId: string }>;
  }
) {
  const startTime = Date.now();

  try {
    logApiRequest('DELETE', '/api/comments/[memorialId]/[mediaId]/[commentId]');

    // Validate and authenticate user
    const session = await requireAuthentication();

    // Validate route parameters
    const validatedParams = (await validateRouteParams(
      params,
      commentRouteParamsSchema.extend({
        commentId: commentRouteParamsSchema.shape.commentId.unwrap(),
      })
    )) as CommentRouteParams & { commentId: string };
    const { memorialId, mediaId, commentId } = validatedParams;

    // Validate media access
    const mediaAccess = await validateMediaAccess(memorialId, mediaId, session);
    if (!mediaAccess.hasAccess) {
      logSecurityEvent('media_access_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]/[commentId]',
        method: 'DELETE',
        userId: session.user.id,
        memorialId,
        mediaId,
        commentId,
        reason: mediaAccess.reason,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'DELETE',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        403,
        duration,
        session.user.id
      );
      return NextResponse.json(createAccessDeniedResponse(mediaAccess.reason), {
        status: 403,
      });
    }

    // Get the existing comment first to check ownership
    const commentsClient = new DynamoCommentsClient();
    const existingComment = await commentsClient.getComment(
      memorialId,
      mediaId,
      commentId
    );

    if (!existingComment) {
      const duration = Date.now() - startTime;
      logApiResponse(
        'DELETE',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        404,
        duration,
        session.user.id
      );
      return NextResponse.json(
        {
          error: 'Not Found',
          message: 'Comment not found',
          timestamp: new Date().toISOString(),
        },
        { status: 404 }
      );
    }

    // Check comment permissions with the existing comment
    const commentPermissions = await checkCommentPermissions(
      memorialId,
      mediaId,
      commentId,
      session,
      'delete',
      existingComment
    );

    if (!commentPermissions.canDelete) {
      logSecurityEvent('comment_permission_denied', {
        endpoint: '/api/comments/[memorialId]/[mediaId]/[commentId]',
        method: 'DELETE',
        userId: session.user.id,
        memorialId,
        mediaId,
        commentId,
        action: 'delete',
        reason: commentPermissions.reason,
        isAuthor: existingComment.userId === session.user.id,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'DELETE',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        403,
        duration,
        session.user.id
      );
      return NextResponse.json(
        createAccessDeniedResponse(
          commentPermissions.reason ||
            'You can only delete your own comments or comments on your memorial'
        ),
        { status: 403 }
      );
    }

    // Delete comment (soft delete)
    await commentsClient.deleteComment({
      memorialId,
      mediaId,
      commentId,
      userId: session.user.id,
    });

    const duration = Date.now() - startTime;
    logApiResponse(
      'DELETE',
      '/api/comments/[memorialId]/[mediaId]/[commentId]',
      200,
      duration,
      session.user.id
    );

    return NextResponse.json(
      {
        message: 'Comment deleted successfully',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse(
        'DELETE',
        '/api/comments/[memorialId]/[mediaId]/[commentId]',
        401,
        duration
      );
      return createAuthErrorResponse();
    }

    // Log error with context
    logError(error as Error, {
      endpoint: '/api/comments/[memorialId]/[mediaId]/[commentId]',
      method: 'DELETE',
      action: 'delete_comment_failed',
    });

    logApiResponse(
      'DELETE',
      '/api/comments/[memorialId]/[mediaId]/[commentId]',
      500,
      duration
    );

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to delete comment. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
