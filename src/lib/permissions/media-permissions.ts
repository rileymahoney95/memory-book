import { Session } from 'next-auth';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';
import { logSecurityEvent, logError } from '@/lib/logger';
import { checkEditTimeWindow, checkMemorialAccess } from './memorial-access';

// Enhanced permission result interfaces
export interface MediaPermissionResult {
  canEdit: boolean;
  canDelete: boolean;
  canView: boolean;
  reason?: string;
  timeRemaining?: number; // Minutes remaining in edit window
  ownershipType?: 'memorial_owner' | 'media_contributor' | 'none';
}

export interface PermissionCheckContext {
  userId: string;
  media: MediaRecord;
  memorial: MemorialRecord;
  session?: Session | null;
  action: 'view' | 'edit' | 'delete';
}

export interface TimeWindowValidation {
  isValid: boolean;
  hoursElapsed: number;
  minutesRemaining: number;
  windowExpired: boolean;
}

/**
 * Enhanced time window validation with detailed timing information
 */
export function validateEditTimeWindow(
  createdAt: string,
  editWindowHours: number = 24
): TimeWindowValidation {
  const created = new Date(createdAt);
  const now = new Date();
  const diffMs = now.getTime() - created.getTime();
  const hoursElapsed = diffMs / (1000 * 60 * 60);
  const minutesElapsed = diffMs / (1000 * 60);
  const windowExpired = hoursElapsed > editWindowHours;
  
  const minutesRemaining = windowExpired 
    ? 0 
    : Math.max(0, (editWindowHours * 60) - minutesElapsed);

  return {
    isValid: !windowExpired,
    hoursElapsed: Math.round(hoursElapsed * 100) / 100, // Round to 2 decimal places
    minutesRemaining: Math.round(minutesRemaining),
    windowExpired
  };
}

/**
 * Determine user's ownership type for a media record
 */
export function determineOwnershipType(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): 'memorial_owner' | 'media_contributor' | 'none' {
  if (memorial.ownerUserId === userId) {
    return 'memorial_owner';
  }
  
  if (media.uploadedByUserId === userId) {
    return 'media_contributor';
  }
  
  return 'none';
}

/**
 * Check if user can edit a media record
 * 
 * Rules:
 * - Memorial owners can edit any media in their memorial
 * - Media contributors can edit their own media within 24-hour window
 * - No one else can edit media
 */
export function canEditMedia(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): boolean {
  const ownershipType = determineOwnershipType(userId, media, memorial);
  
  // Memorial owners can edit any media
  if (ownershipType === 'memorial_owner') {
    return true;
  }
  
  // Media contributors can edit their own media within time window
  if (ownershipType === 'media_contributor') {
    const timeWindow = validateEditTimeWindow(media.createdAt);
    return timeWindow.isValid;
  }
  
  return false;
}

/**
 * Check if user can delete a media record
 * 
 * Rules:
 * - Memorial owners can delete any media in their memorial
 * - Media contributors can delete their own media within 24-hour window
 * - No one else can delete media
 */
export function canDeleteMedia(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): boolean {
  const ownershipType = determineOwnershipType(userId, media, memorial);
  
  // Memorial owners can delete any media
  if (ownershipType === 'memorial_owner') {
    return true;
  }
  
  // Media contributors can delete their own media within time window
  if (ownershipType === 'media_contributor') {
    const timeWindow = validateEditTimeWindow(media.createdAt);
    return timeWindow.isValid;
  }
  
  return false;
}

/**
 * Check if user can view a media record
 * 
 * Rules:
 * - Anyone with memorial access can view media
 * - Deleted media cannot be viewed
 */
export function canViewMedia(
  media: MediaRecord,
  hasMemorialAccess: boolean
): boolean {
  // Can't view deleted media
  if (media.status === 'deleted' || media.deletedAt) {
    return false;
  }
  
  // Must have memorial access
  return hasMemorialAccess;
}

/**
 * Comprehensive media permissions check with enhanced context
 */
export async function checkMediaPermissions(
  context: PermissionCheckContext
): Promise<MediaPermissionResult> {
  try {
    const { userId, media, memorial, session, action } = context;
    
    // Validate media record
    const mediaValidation = validateMediaRecord(media);
    if (!mediaValidation.valid) {
      return {
        canEdit: false,
        canDelete: false,
        canView: false,
        reason: mediaValidation.reason,
        ownershipType: 'none'
      };
    }

    // Determine ownership type
    const ownershipType = determineOwnershipType(userId, media, memorial);
    
    // Get time window information for contributors
    let timeWindow: TimeWindowValidation | undefined;
    if (ownershipType === 'media_contributor') {
      timeWindow = validateEditTimeWindow(media.createdAt);
    }

    // Check basic permissions
    const permissions = {
      canEdit: canEditMedia(userId, media, memorial),
      canDelete: canDeleteMedia(userId, media, memorial),
      canView: canViewMedia(media, true), // Assume memorial access if we got this far
    };

    // Determine specific permission for requested action
    let hasPermission = false;
    let reason: string | undefined;

    switch (action) {
      case 'view':
        hasPermission = permissions.canView;
        reason = !hasPermission ? 'Media has been deleted or is not accessible' : undefined;
        break;
        
      case 'edit':
        hasPermission = permissions.canEdit;
        if (!hasPermission) {
          reason = getPermissionDeniedReason(ownershipType, timeWindow, 'edit');
        }
        break;
        
      case 'delete':
        hasPermission = permissions.canDelete;
        if (!hasPermission) {
          reason = getPermissionDeniedReason(ownershipType, timeWindow, 'delete');
        }
        break;
    }

    // Log security events for denied actions
    if (!hasPermission) {
      logSecurityEvent('media_permission_denied', {
        userId,
        memorialId: memorial.memorialId,
        mediaId: media.uuid,
        action,
        reason,
        ownershipType,
        isMemorialOwner: ownershipType === 'memorial_owner',
        isMediaOwner: ownershipType === 'media_contributor',
        mediaCreatedAt: media.createdAt,
        timeWindowExpired: timeWindow?.windowExpired,
        hoursElapsed: timeWindow?.hoursElapsed,
      });
    }

    return {
      ...permissions,
      reason,
      ownershipType,
      timeRemaining: timeWindow?.minutesRemaining,
    };
  } catch (error) {
    logError(error as Error, {
      action: 'check_media_permissions',
      userId: context.userId,
      memorialId: context.memorial.memorialId,
      mediaId: context.media.uuid,
      operation: context.action,
    });

    return {
      canEdit: false,
      canDelete: false,
      canView: false,
      reason: 'Error checking media permissions',
      ownershipType: 'none'
    };
  }
}

/**
 * Legacy function for backward compatibility
 */
export async function checkMediaPermissionsLegacy(
  userId: string | null,
  media: MediaRecord,
  memorial: MemorialRecord,
  hasMemorialAccess: boolean,
  action: 'view' | 'edit' | 'delete'
): Promise<MediaPermissionResult> {
  if (!userId) {
    return {
      canEdit: false,
      canDelete: false,
      canView: canViewMedia(media, hasMemorialAccess),
      reason: 'Authentication required for media operations',
      ownershipType: 'none'
    };
  }

  return checkMediaPermissions({
    userId,
    media,
    memorial,
    action,
  });
}

/**
 * Get user-friendly permission denied reason
 */
function getPermissionDeniedReason(
  ownershipType: 'memorial_owner' | 'media_contributor' | 'none',
  timeWindow: TimeWindowValidation | undefined,
  action: 'edit' | 'delete'
): string {
  switch (ownershipType) {
    case 'memorial_owner':
      return `Memorial owners should be able to ${action} media`; // This shouldn't happen
      
    case 'media_contributor':
      if (timeWindow?.windowExpired) {
        const remainingHours = Math.ceil((24 - timeWindow.hoursElapsed) * 100) / 100;
        return `${action} window expired. You had 24 hours from upload to ${action} your media (${timeWindow.hoursElapsed.toFixed(1)} hours have passed)`;
      }
      return `Unable to ${action} your media within the time window`;
      
    case 'none':
    default:
      return `You can only ${action} your own media within 24 hours of upload`;
  }
}

/**
 * Validate that media record exists and is not deleted
 */
export function validateMediaRecord(media: MediaRecord | null): {
  valid: boolean;
  reason?: string;
} {
  if (!media) {
    return {
      valid: false,
      reason: 'Media not found',
    };
  }

  if (media.status === 'deleted' || media.deletedAt) {
    return {
      valid: false,
      reason: 'Media has been deleted',
    };
  }

  return { valid: true };
}

/**
 * Get user-friendly permission description with detailed timing
 */
export function getPermissionDescription(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): string {
  const ownershipType = determineOwnershipType(userId, media, memorial);
  
  switch (ownershipType) {
    case 'memorial_owner':
      return 'Memorial owner - can edit/delete any media';
      
    case 'media_contributor': {
      const timeWindow = validateEditTimeWindow(media.createdAt);
      if (timeWindow.isValid) {
        const hoursRemaining = Math.floor(timeWindow.minutesRemaining / 60);
        const minutesRemaining = timeWindow.minutesRemaining % 60;
        
        if (hoursRemaining > 0) {
          return `Your media - can edit/delete for ${hoursRemaining}h ${minutesRemaining}m more`;
        } else {
          return `Your media - can edit/delete for ${minutesRemaining} minutes more`;
        }
      } else {
        return `Your media - edit/delete window expired (${timeWindow.hoursElapsed.toFixed(1)} hours ago)`;
      }
    }
    
    case 'none':
    default:
      return 'Cannot edit/delete - not your media';
  }
}

/**
 * Check if user has any ownership rights to media
 */
export function hasMediaOwnership(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): boolean {
  const ownershipType = determineOwnershipType(userId, media, memorial);
  return ownershipType !== 'none';
}

/**
 * Get permission summary for UI display
 */
export function getPermissionSummary(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): {
  canEdit: boolean;
  canDelete: boolean;
  ownershipType: 'memorial_owner' | 'media_contributor' | 'none';
  timeRemaining?: number;
  description: string;
} {
  const ownershipType = determineOwnershipType(userId, media, memorial);
  let timeWindow: TimeWindowValidation | undefined;
  
  if (ownershipType === 'media_contributor') {
    timeWindow = validateEditTimeWindow(media.createdAt);
  }
  
  return {
    canEdit: canEditMedia(userId, media, memorial),
    canDelete: canDeleteMedia(userId, media, memorial),
    ownershipType,
    timeRemaining: timeWindow?.minutesRemaining,
    description: getPermissionDescription(userId, media, memorial),
  };
}

/**
 * Helper to create media permission error response
 */
export function createMediaPermissionError(
  action: string,
  reason?: string
): {
  error: string;
  message: string;
  timestamp: string;
} {
  return {
    error: 'Media Permission Denied',
    message: reason || `You do not have permission to ${action} this media`,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Example usage function showing how to use the permission system
 * This is for documentation purposes
 */
export async function examplePermissionUsage(
  userId: string,
  mediaRecord: MediaRecord,
  memorial: MemorialRecord
): Promise<void> {
  // Example 1: Check comprehensive permissions
  const permissionResult = await checkMediaPermissions({
    userId,
    media: mediaRecord,
    memorial,
    action: 'edit'
  });

  if (permissionResult.canEdit) {
    console.log('User can edit media');
    console.log(`Ownership type: ${permissionResult.ownershipType}`);
    
    if (permissionResult.timeRemaining) {
      console.log(`Time remaining: ${permissionResult.timeRemaining} minutes`);
    }
  } else {
    console.log(`Edit denied: ${permissionResult.reason}`);
  }

  // Example 2: Get permission summary for UI
  const summary = getPermissionSummary(userId, mediaRecord, memorial);
  console.log(`UI Description: ${summary.description}`);

  // Example 3: Check specific permissions
  const canEdit = canEditMedia(userId, mediaRecord, memorial);
  const canDelete = canDeleteMedia(userId, mediaRecord, memorial);
  
  console.log(`Can edit: ${canEdit}, Can delete: ${canDelete}`);

  // Example 4: Time window validation
  const timeWindow = validateEditTimeWindow(mediaRecord.createdAt);
  console.log(`Time window valid: ${timeWindow.isValid}`);
  console.log(`Hours elapsed: ${timeWindow.hoursElapsed}`);
  console.log(`Minutes remaining: ${timeWindow.minutesRemaining}`);
}