'use client';

import { useState, useEffect } from 'react';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { MediaRecordWithSocial } from '@/lib/dynamo/types/media-with-social';
import { LikeButton } from './like-button';
import { SocialStats } from './social-stats';
import { CommentsPreview } from './comments-preview';
import { Button } from '@/components/ui/button';
import { MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MemoryCardSocialProps {
  media: MediaRecordWithSocial | MediaRecord;
  memorialId: string;
  currentUserId?: string;
  currentUserName?: string;
  onCommentsModalOpen?: (mediaId: string) => void;
  className?: string;
  compact?: boolean;
}

// Type guard to check if media has social data
function hasSocialData(
  media: MediaRecordWithSocial | MediaRecord
): media is MediaRecordWithSocial {
  return 'likesCount' in media;
}

export function MemoryCardSocial({
  media,
  memorialId,
  currentUserId,
  currentUserName,
  onCommentsModalOpen,
  className,
  compact = false,
}: MemoryCardSocialProps) {
  const [localLikesCount, setLocalLikesCount] = useState(
    hasSocialData(media) ? media.likesCount : 0
  );
  const [localCommentsCount, setLocalCommentsCount] = useState(
    hasSocialData(media) ? media.commentsCount : 0
  );

  // Sync local state with prop changes
  useEffect(() => {
    if (hasSocialData(media)) {
      setLocalLikesCount(media.likesCount);
      setLocalCommentsCount(media.commentsCount);
    }
  }, [media]);

  const initialLiked = hasSocialData(media) ? media.userHasLiked : false;
  const recentComments = hasSocialData(media)
    ? media.recentComments
    : undefined;

  const handleLikeCountChange = (newCount: number) => {
    setLocalLikesCount(newCount);
  };

  const handleCommentsClick = () => {
    onCommentsModalOpen?.(media.uuid);
  };

  if (compact) {
    return (
      <div className={cn('flex items-center gap-3', className)}>
        <LikeButton
          memorialId={memorialId}
          mediaId={media.uuid}
          initialLiked={initialLiked}
          initialCount={localLikesCount}
          onCountChange={handleLikeCountChange}
          compact
        />

        <Button
          variant='ghost'
          size='sm'
          onClick={handleCommentsClick}
          className='h-8 px-2 gap-1 hover:bg-blue-50 hover:text-blue-600 transition-colors'
        >
          <MessageCircle className='w-3 h-3' />
          <span className='text-xs'>{localCommentsCount}</span>
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {/* Social Actions */}
      <div className='flex items-center justify-between'>
        <div className='flex items-center gap-3'>
          <LikeButton
            memorialId={memorialId}
            mediaId={media.uuid}
            initialLiked={initialLiked}
            initialCount={localLikesCount}
            onCountChange={handleLikeCountChange}
          />

          <Button
            variant='ghost'
            size='sm'
            onClick={handleCommentsClick}
            className='gap-1.5 hover:bg-blue-50 hover:text-blue-600 transition-colors'
          >
            <MessageCircle className='w-4 h-4' />
            <span className='text-sm'>{localCommentsCount}</span>
          </Button>
        </div>

        <SocialStats
          likesCount={localLikesCount}
          commentsCount={localCommentsCount}
          compact
          onCommentsClick={handleCommentsClick}
        />
      </div>

      {/* Comments Preview */}
      {recentComments && recentComments.length > 0 && (
        <CommentsPreview
          comments={recentComments}
          totalCount={localCommentsCount}
          maxDisplay={2}
          onViewAll={handleCommentsClick}
        />
      )}
    </div>
  );
}

export default MemoryCardSocial;
