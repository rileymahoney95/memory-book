'use client';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CommentRecord } from '@/lib/dynamo/types/comment.record';

interface CommentsPreviewProps {
  comments: CommentRecord[];
  totalCount: number;
  maxDisplay?: number;
  onViewAll?: () => void;
  className?: string;
}

// Safe contributor name display following CLAUDE.md patterns
function getContributorName(comment: CommentRecord): string {
  const firstName = comment.userFirstName?.trim();
  const lastName = comment.userLastName?.trim();

  if (!firstName && !lastName) {
    return 'Anonymous';
  }

  if (firstName && lastName) {
    return `${firstName} ${lastName.slice(0, 1)}.`;
  }

  return firstName || lastName || 'Anonymous';
}

function getInitials(comment: CommentRecord): string {
  const firstName = comment.userFirstName?.trim();
  const lastName = comment.userLastName?.trim();
  
  if (firstName && lastName) {
    return `${firstName[0]}${lastName[0]}`.toUpperCase();
  }
  
  if (firstName) {
    return firstName.slice(0, 2).toUpperCase();
  }
  
  if (lastName) {
    return lastName.slice(0, 2).toUpperCase();
  }
  
  return 'AN';
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

export function CommentsPreview({
  comments,
  totalCount,
  maxDisplay = 2,
  onViewAll,
  className,
}: CommentsPreviewProps) {
  const displayedComments = comments.slice(0, maxDisplay);
  const hiddenCount = Math.max(0, totalCount - maxDisplay);

  if (comments.length === 0) {
    return null;
  }

  return (
    <div className={cn('space-y-2', className)}>
      {/* Comments Preview */}
      <div className="space-y-1.5">
        {displayedComments.map((comment) => (
          <div key={comment.commentId} className="flex items-start gap-2">
            <Avatar className="w-6 h-6 flex-shrink-0">
              <AvatarFallback className="text-xs bg-muted">
                {getInitials(comment)}
              </AvatarFallback>
            </Avatar>
            
            <div className="flex-1 min-w-0">
              <div className="text-xs">
                <span className="font-medium text-foreground">
                  {getContributorName(comment)}
                </span>
                <span className="ml-1 text-muted-foreground">
                  {truncateText(comment.content, 80)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* View All Button */}
      {(hiddenCount > 0 || totalCount > maxDisplay) && onViewAll && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onViewAll}
          className="h-6 p-0 text-xs text-muted-foreground hover:text-foreground"
        >
          <MessageCircle className="w-3 h-3 mr-1" />
          {totalCount === 1 
            ? 'View comment'
            : hiddenCount > 0 
              ? `View all ${totalCount} comments`
              : `View ${totalCount} comments`
          }
        </Button>
      )}
    </div>
  );
}

export default CommentsPreview;