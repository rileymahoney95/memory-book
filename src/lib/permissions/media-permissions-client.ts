import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';

// Client-safe version of media permissions (no server-side logger imports)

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