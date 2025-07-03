'use client';

import { Button } from '@/components/ui/button';
import { Heart, MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SocialStatsProps {
  likesCount: number;
  commentsCount: number;
  compact?: boolean;
  onLikesClick?: () => void;
  onCommentsClick?: () => void;
  className?: string;
  showIcons?: boolean;
}

function formatCount(count: number): string {
  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1)}M`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`;
  }
  return count.toString();
}

export function SocialStats({
  likesCount,
  commentsCount,
  compact = false,
  onLikesClick,
  onCommentsClick,
  className,
  showIcons = true,
}: SocialStatsProps) {
  const hasLikes = likesCount > 0;
  const hasComments = commentsCount > 0;
  const hasInteractions = hasLikes || hasComments;

  if (!hasInteractions && compact) {
    return null;
  }

  const getLikesText = () => {
    if (likesCount === 0) return compact ? '0' : 'No likes yet';
    if (likesCount === 1) return '1 like';
    return `${formatCount(likesCount)} likes`;
  };

  const getCommentsText = () => {
    if (commentsCount === 0) return compact ? '0' : 'No comments yet';
    if (commentsCount === 1) return '1 comment';
    return `${formatCount(commentsCount)} comments`;
  };

  if (compact) {
    return (
      <div className={cn('flex items-center gap-3 text-sm text-muted-foreground', className)}>
        {(hasLikes || !hasInteractions) && (
          <Button
            variant="ghost"
            size="sm"
            className="h-auto p-0 hover:bg-transparent hover:text-red-600 transition-colors"
            onClick={onLikesClick}
            disabled={!onLikesClick}
          >
            <div className="flex items-center gap-1">
              {showIcons && (
                <Heart className="w-3 h-3" />
              )}
              <span className="text-xs">{formatCount(likesCount)}</span>
            </div>
          </Button>
        )}

        {(hasComments || !hasInteractions) && (
          <Button
            variant="ghost"
            size="sm"
            className="h-auto p-0 hover:bg-transparent hover:text-blue-600 transition-colors"
            onClick={onCommentsClick}
            disabled={!onCommentsClick}
          >
            <div className="flex items-center gap-1">
              {showIcons && (
                <MessageCircle className="w-3 h-3" />
              )}
              <span className="text-xs">{formatCount(commentsCount)}</span>
            </div>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className={cn('space-y-1', className)}>
      {hasLikes && (
        <Button
          variant="ghost"
          size="sm"
          className="h-auto p-0 justify-start hover:bg-transparent hover:text-red-600 transition-colors"
          onClick={onLikesClick}
          disabled={!onLikesClick}
        >
          <div className="flex items-center gap-1.5">
            {showIcons && (
              <Heart className="w-4 h-4 fill-red-500 text-red-500" />
            )}
            <span className="text-sm font-medium">{getLikesText()}</span>
          </div>
        </Button>
      )}

      {hasComments && (
        <Button
          variant="ghost"
          size="sm"
          className="h-auto p-0 justify-start hover:bg-transparent hover:text-blue-600 transition-colors"
          onClick={onCommentsClick}
          disabled={!onCommentsClick}
        >
          <div className="flex items-center gap-1.5">
            {showIcons && (
              <MessageCircle className="w-4 h-4" />
            )}
            <span className="text-sm font-medium">{getCommentsText()}</span>
          </div>
        </Button>
      )}

      {!hasInteractions && (
        <div className="text-sm text-muted-foreground">
          Be the first to interact with this memory
        </div>
      )}
    </div>
  );
}

export default SocialStats;