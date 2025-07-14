import { Session } from 'next-auth';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
// import { DynamoCommentsClient } from '@/lib/dynamo/comments-client';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';
import { CommentRecord } from '@/lib/dynamo/types/comment.record';
import { logSecurityEvent, logError } from '@/lib/logger';

// Memorial visibility and access types
export type MemorialVisibility = 'public' | 'private';
export type AccessLevel = 'owner' | 'contributor' | 'viewer' | 'none';

// Permission check results
export interface MemorialAccessResult {
  hasAccess: boolean;
  accessLevel: AccessLevel;
  memorial?: MemorialRecord;
  reason?: string;
}

export interface CommentPermissionResult {
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  comment?: CommentRecord;
  reason?: string;
}

// Rate limiting tracking (in-memory for now, could be moved to Redis in production)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// Helper function to clean up expired rate limit entries
function cleanupRateLimit() {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}

/**
 * Check if user has access to a memorial
 */
export async function checkMemorialAccess(
  memorialId: string,
  session: Session | null,
  requiredLevel: AccessLevel = 'viewer'
): Promise<MemorialAccessResult> {
  try {
    const memorialsClient = new DynamoMemorialsClient();
    const memorial = await memorialsClient.getMemorial(memorialId);

    if (!memorial) {
      return {
        hasAccess: false,
        accessLevel: 'none',
        reason: 'Memorial not found',
      };
    }

    // Determine access level
    let accessLevel: AccessLevel = 'none';

    if (session?.user?.id) {
      if (memorial.ownerUserId === session.user.id) {
        accessLevel = 'owner';
      } else {
        // For now, authenticated users are contributors
        // In the future, we might have explicit family member lists
        accessLevel = 'contributor';
      }
    } else {
      // Unauthenticated users can only view public memorials
      if (memorial.visibility === 'public') {
        accessLevel = 'viewer';
      }
    }

    // Check if access level meets requirement
    const accessLevels: Record<AccessLevel, number> = {
      none: 0,
      viewer: 1,
      contributor: 2,
      owner: 3,
    };

    const hasAccess = accessLevels[accessLevel] >= accessLevels[requiredLevel];

    if (!hasAccess) {
      logSecurityEvent('memorial_access_denied', {
        memorialId,
        userId: session?.user?.id,
        requiredLevel,
        actualLevel: accessLevel,
        memorialVisibility: memorial.visibility,
      });
    }

    return {
      hasAccess,
      accessLevel,
      memorial,
      reason: hasAccess ? undefined : `Requires ${requiredLevel} access, have ${accessLevel}`,
    };
  } catch (error) {
    logError(error as Error, {
      action: 'check_memorial_access',
      memorialId,
      userId: session?.user?.id,
    });

    return {
      hasAccess: false,
      accessLevel: 'none',
      reason: 'Error checking memorial access',
    };
  }
}

/**
 * Check comment-specific permissions
 */
export async function checkCommentPermissions(
  memorialId: string,
  mediaId: string,
  commentId: string | null,
  session: Session | null,
  action: 'create' | 'read' | 'update' | 'delete',
  existingComment?: CommentRecord
): Promise<CommentPermissionResult> {
  try {
    // First check memorial access
    const memorialAccess = await checkMemorialAccess(
      memorialId,
      session,
      action === 'read' ? 'viewer' : 'contributor'
    );

    if (!memorialAccess.hasAccess) {
      return {
        canCreate: false,
        canRead: false,
        canUpdate: false,
        canDelete: false,
        reason: memorialAccess.reason,
      };
    }

    const comment: CommentRecord | undefined = existingComment;

    // For update/delete operations, ensure we have comment data
    if (commentId && (action === 'update' || action === 'delete') && !comment) {
      return {
        canCreate: false,
        canRead: false,
        canUpdate: false,
        canDelete: false,
        reason: 'Comment data required for this operation',
      };
    }

    // Determine permissions based on action and access level
    const permissions = {
      canCreate: false,
      canRead: false,
      canUpdate: false,
      canDelete: false,
    };

    switch (action) {
      case 'create':
        // Contributors and owners can create comments
        permissions.canCreate = ['contributor', 'owner'].includes(memorialAccess.accessLevel);
        break;

      case 'read':
        // Anyone with memorial access can read comments
        permissions.canRead = memorialAccess.hasAccess;
        break;

      case 'update':
        if (comment && session?.user?.id) {
          // Only comment author can update, and within time limit
          const isAuthor = comment.userId === session.user.id;
          const isWithinEditWindow = checkEditTimeWindow(comment.createdAt);
          permissions.canUpdate = isAuthor && isWithinEditWindow;
        }
        break;

      case 'delete':
        if (comment && session?.user?.id) {
          // Comment author or memorial owner can delete
          const isAuthor = comment.userId === session.user.id;
          const isMemorialOwner = memorialAccess.accessLevel === 'owner';
          permissions.canDelete = isAuthor || isMemorialOwner;
        }
        break;
    }

    return {
      ...permissions,
      comment,
    };
  } catch (error) {
    logError(error as Error, {
      action: 'check_comment_permissions',
      memorialId,
      mediaId,
      commentId,
      userId: session?.user?.id,
      operation: action,
    });

    return {
      canCreate: false,
      canRead: false,
      canUpdate: false,
      canDelete: false,
      reason: 'Error checking comment permissions',
    };
  }
}

/**
 * Check if comment is within edit time window (24 hours)
 */
export function checkEditTimeWindow(createdAt: string): boolean {
  const created = new Date(createdAt);
  const now = new Date();
  const hoursDiff = (now.getTime() - created.getTime()) / (1000 * 60 * 60);
  return hoursDiff <= 24;
}

/**
 * Rate limiting check
 */
export function checkRateLimit(
  userId: string,
  action: 'comment' | 'like',
  maxPerHour: number = action === 'comment' ? 10 : 100
): { allowed: boolean; resetTime?: number; remaining?: number } {
  cleanupRateLimit(); // Clean up expired entries

  const key = `${userId}:${action}`;
  const now = Date.now();
  const windowMs = 60 * 60 * 1000; // 1 hour

  const current = rateLimitStore.get(key);

  if (!current) {
    // First request in this window
    rateLimitStore.set(key, { count: 1, resetTime: now + windowMs });
    return { allowed: true, remaining: maxPerHour - 1 };
  }

  if (now > current.resetTime) {
    // Window has expired, reset
    rateLimitStore.set(key, { count: 1, resetTime: now + windowMs });
    return { allowed: true, remaining: maxPerHour - 1 };
  }

  if (current.count >= maxPerHour) {
    // Rate limit exceeded
    logSecurityEvent('rate_limit_exceeded', {
      userId,
      action,
      count: current.count,
      maxPerHour,
    });

    return {
      allowed: false,
      resetTime: current.resetTime,
      remaining: 0,
    };
  }

  // Increment count
  current.count++;
  rateLimitStore.set(key, current);

  return {
    allowed: true,
    remaining: maxPerHour - current.count,
  };
}

/**
 * Validate media exists and is accessible
 */
export async function validateMediaAccess(
  memorialId: string,
  mediaId: string,
  session: Session | null
): Promise<{ hasAccess: boolean; reason?: string }> {
  try {
    // First check memorial access
    const memorialAccess = await checkMemorialAccess(memorialId, session, 'viewer');
    
    if (!memorialAccess.hasAccess) {
      return {
        hasAccess: false,
        reason: memorialAccess.reason,
      };
    }

    // For now, if you have memorial access, you have media access
    // In the future, we might add per-media permissions
    return { hasAccess: true };
  } catch (error) {
    logError(error as Error, {
      action: 'validate_media_access',
      memorialId,
      mediaId,
      userId: session?.user?.id,
    });

    return {
      hasAccess: false,
      reason: 'Error validating media access',
    };
  }
}

/**
 * Helper to create a standardized access denied response
 */
export function createAccessDeniedResponse(reason?: string) {
  return {
    error: 'Access Denied',
    message: reason || 'You do not have permission to access this resource',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Helper to create a rate limit exceeded response
 */
export function createRateLimitResponse(resetTime: number, action: string) {
  const resetDate = new Date(resetTime);
  return {
    error: 'Rate Limit Exceeded',
    message: `Too many ${action} requests. Please try again later.`,
    retryAfter: Math.ceil((resetTime - Date.now()) / 1000), // Seconds until reset
    resetTime: resetDate.toISOString(),
    timestamp: new Date().toISOString(),
  };
}