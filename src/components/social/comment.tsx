'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { MoreHorizontal, Edit2, Trash2, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CommentRecord } from '@/lib/dynamo/types/comment.record';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface CommentProps {
  comment: CommentRecord;
  currentUserId?: string;
  isMemorialOwner?: boolean;
  onEdit?: (commentId: string, newContent: string, editReason?: string) => Promise<void>;
  onDelete?: (commentId: string) => Promise<void>;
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

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'Just now';
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes}m ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours}h ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays}d ago`;
  }

  return date.toLocaleDateString();
}

function checkEditTimeWindow(createdAt: string): boolean {
  const created = new Date(createdAt);
  const now = new Date();
  const hoursDiff = (now.getTime() - created.getTime()) / (1000 * 60 * 60);
  return hoursDiff <= 24;
}

export function Comment({
  comment,
  currentUserId,
  isMemorialOwner = false,
  onEdit,
  onDelete,
  className,
}: CommentProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [editReason, setEditReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isAuthor = currentUserId === comment.userId;
  const canEdit = isAuthor && checkEditTimeWindow(comment.createdAt) && onEdit;
  const canDelete = (isAuthor || isMemorialOwner) && onDelete;
  const hasEditHistory = comment.editHistory && comment.editHistory.length > 0;

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      // Set cursor to end
      const length = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(length, length);
    }
  }, [isEditing]);

  const handleEditStart = () => {
    setIsEditing(true);
    setEditContent(comment.content);
    setEditReason('');
  };

  const handleEditCancel = () => {
    setIsEditing(false);
    setEditContent(comment.content);
    setEditReason('');
  };

  const handleEditSubmit = async () => {
    if (!onEdit || editContent.trim() === comment.content.trim()) {
      handleEditCancel();
      return;
    }

    setIsSubmitting(true);
    try {
      await onEdit(comment.commentId, editContent.trim(), editReason.trim() || undefined);
      setIsEditing(false);
      setEditReason('');
    } catch (error) {
      console.error('Failed to edit comment:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete || !confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    setIsDeleting(true);
    try {
      await onDelete(comment.commentId);
    } catch (error) {
      console.error('Failed to delete comment:', error);
      setIsDeleting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleEditSubmit();
    }
    if (e.key === 'Escape') {
      handleEditCancel();
    }
  };

  if (isDeleting) {
    return (
      <div className={cn('animate-pulse opacity-50 p-4 rounded-lg border', className)}>
        <div className="text-center text-sm text-muted-foreground">
          Deleting comment...
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-start gap-3">
        <Avatar className="w-8 h-8 flex-shrink-0">
          <AvatarFallback className="text-xs bg-muted">
            {getInitials(comment)}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-sm text-foreground">
              {getContributorName(comment)}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatTimestamp(comment.createdAt)}
            </span>
            {hasEditHistory && (
              <span className="text-xs text-muted-foreground italic">
                (edited)
              </span>
            )}
          </div>

          {isEditing ? (
            <div className="space-y-2">
              <Textarea
                ref={textareaRef}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                onKeyDown={handleKeyDown}
                className="min-h-[60px] resize-none"
                placeholder="Edit your comment..."
                maxLength={1000}
                disabled={isSubmitting}
              />
              
              <Textarea
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                className="min-h-[40px] resize-none text-sm"
                placeholder="Reason for edit (optional)"
                maxLength={200}
                disabled={isSubmitting}
              />

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleEditSubmit}
                  disabled={isSubmitting || editContent.trim().length === 0}
                  className="h-7 px-2"
                >
                  <Check className="w-3 h-3 mr-1" />
                  {isSubmitting ? 'Saving...' : 'Save'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleEditCancel}
                  disabled={isSubmitting}
                  className="h-7 px-2"
                >
                  <X className="w-3 h-3 mr-1" />
                  Cancel
                </Button>
                <div className="text-xs text-muted-foreground ml-auto">
                  {editContent.length}/1000
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-foreground whitespace-pre-wrap break-words">
              {comment.content}
            </div>
          )}
        </div>

        {(canEdit || canDelete) && !isEditing && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreHorizontal className="w-3 h-3" />
                <span className="sr-only">Comment options</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-32">
              {canEdit && (
                <DropdownMenuItem onClick={handleEditStart}>
                  <Edit2 className="w-3 h-3 mr-2" />
                  Edit
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem 
                  onClick={handleDelete}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="w-3 h-3 mr-2" />
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}

export default Comment;