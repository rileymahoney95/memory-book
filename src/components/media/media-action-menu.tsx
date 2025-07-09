'use client';

import { useState } from 'react';
import { MoreHorizontal, Edit, Trash2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';
import { getPermissionSummary } from '@/lib/permissions/media-permissions-client';

interface MediaActionMenuProps {
  media: MediaRecord;
  memorial: MemorialRecord;
  currentUserId: string;
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
}

export function MediaActionMenu({
  media,
  memorial,
  currentUserId,
  onEdit,
  onDelete,
  className = '',
}: MediaActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Get permission summary for the current user
  const permissions = getPermissionSummary(currentUserId, media, memorial);

  // If user has no permissions, don't show the menu
  if (!permissions.canEdit && !permissions.canDelete) {
    return null;
  }

  // Format time remaining for display
  const formatTimeRemaining = (minutes: number) => {
    if (minutes < 60) {
      return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={`h-8 w-8 p-0 text-white hover:bg-white/20 ${className}`}
        >
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Open memory actions menu</span>
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="end" className="w-56">
        {/* Time remaining indicator for contributors */}
        {permissions.ownershipType === 'media_contributor' && permissions.timeRemaining && (
          <>
            <div className="px-2 py-1.5 text-xs text-gray-500 flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>Edit window: {formatTimeRemaining(permissions.timeRemaining)} left</span>
            </div>
            <DropdownMenuSeparator />
          </>
        )}

        {/* Edit option */}
        {permissions.canEdit && (
          <DropdownMenuItem 
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
              setIsOpen(false);
            }}
            className="flex items-center gap-2"
          >
            <Edit className="h-4 w-4" />
            <span>Edit memory</span>
          </DropdownMenuItem>
        )}

        {/* Delete option */}
        {permissions.canDelete && (
          <DropdownMenuItem 
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
              setIsOpen(false);
            }}
            className="flex items-center gap-2 text-red-600 focus:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete memory</span>
          </DropdownMenuItem>
        )}

        {/* Ownership type indicator */}
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5 text-xs text-gray-500">
          {permissions.ownershipType === 'memorial_owner' && 'Memorial owner'}
          {permissions.ownershipType === 'media_contributor' && 'Your memory'}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}