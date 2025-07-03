'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import LoadingSpinner from '@/components/ui/loading-spinner';
import { MessageCircle, ChevronDown, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CommentRecord } from '@/lib/dynamo/types/comment.record';
import { Comment } from './comment';
import { CommentForm } from './comment-form';

interface CommentsSectionProps {
  memorialId: string;
  mediaId: string;
  initialComments?: CommentRecord[];
  currentUserId?: string;
  currentUserName?: string;
  isMemorialOwner?: boolean;
  maxDisplayComments?: number;
  showForm?: boolean;
  compact?: boolean;
  className?: string;
  onCommentsChange?: (count: number, comments?: CommentRecord[]) => void;
  isModal?: boolean;
  showCommentsList?: boolean;
}

export function CommentsSection({
  memorialId,
  mediaId,
  initialComments = [],
  currentUserId,
  currentUserName,
  isMemorialOwner = false,
  maxDisplayComments,
  showForm = true,
  compact = false,
  className,
  onCommentsChange,
  isModal = false,
  showCommentsList = true,
}: CommentsSectionProps) {
  const [comments, setComments] = useState<CommentRecord[]>(initialComments);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [lastEvaluatedKey, setLastEvaluatedKey] = useState<
    string | undefined
  >();
  const [error, setError] = useState<string | null>(null);

  // Sync local state when initialComments changes (important for modal updates)
  useEffect(() => {
    setComments(initialComments);
  }, [initialComments]);

  // Determine displayed comments - no limits in modal mode
  const displayedComments =
    maxDisplayComments && !isModal
      ? comments.slice(0, maxDisplayComments)
      : comments;
  const hiddenCount =
    maxDisplayComments && !isModal
      ? Math.max(0, comments.length - maxDisplayComments)
      : 0;

  useEffect(() => {
    onCommentsChange?.(comments.length, comments);
  }, [comments.length, comments, onCommentsChange]);

  const fetchComments = useCallback(
    async (isLoadMore = false) => {
      if (isLoadMore) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const url = new URL(
          `/api/comments/${memorialId}/${mediaId}`,
          window.location.origin
        );
        if (isLoadMore && lastEvaluatedKey) {
          url.searchParams.set('lastKey', JSON.stringify(lastEvaluatedKey));
        }
        url.searchParams.set('limit', '20');
        url.searchParams.set('sortOrder', 'desc');

        const response = await fetch(url);
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to load comments');
        }

        const data = await response.json();

        if (isLoadMore) {
          setComments((prev) => [...prev, ...data.comments]);
        } else {
          setComments(data.comments);
        }

        setLastEvaluatedKey(data.lastEvaluatedKey);
        setHasMore(!!data.lastEvaluatedKey);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Failed to load comments';
        setError(errorMessage);
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [memorialId, mediaId, lastEvaluatedKey]
  );

  const handleCreateComment = async (content: string) => {
    try {
      const response = await fetch(`/api/comments/${memorialId}/${mediaId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to post comment');
      }

      const data = await response.json();

      // Add new comment to the beginning of the list (newest first)
      setComments((prev) => [data.comment, ...prev]);
    } catch (error) {
      throw error; // Re-throw to let CommentForm handle the error display
    }
  };

  const handleEditComment = async (commentId: string, newContent: string) => {
    try {
      const response = await fetch(
        `/api/comments/${memorialId}/${mediaId}/${commentId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: newContent }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update comment');
      }

      const data = await response.json();

      // Update the comment in the list
      setComments((prev) =>
        prev.map((comment) =>
          comment.commentId === commentId ? data.comment : comment
        )
      );
    } catch (error) {
      throw error;
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const response = await fetch(
        `/api/comments/${memorialId}/${mediaId}/${commentId}`,
        {
          method: 'DELETE',
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete comment');
      }

      // Remove comment from the list
      setComments((prev) =>
        prev.filter((comment) => comment.commentId !== commentId)
      );
    } catch (error) {
      throw error;
    }
  };

  const handleRefresh = () => {
    setLastEvaluatedKey(undefined);
    fetchComments(false);
  };

  // Initial load if no initial comments provided
  useEffect(() => {
    if (initialComments.length === 0 && showCommentsList) {
      fetchComments(false);
    }
  }, [fetchComments, initialComments.length, showCommentsList]);

  // Skeleton loading component for modal
  const CommentSkeleton = () => (
    <div className='space-y-3'>
      {[...Array(3)].map((_, i) => (
        <div key={i} className='flex gap-3 animate-pulse'>
          <div className='w-8 h-8 bg-gray-200 rounded-full shrink-0' />
          <div className='flex-1 space-y-2'>
            <div className='h-3 bg-gray-200 rounded w-1/4' />
            <div className='h-4 bg-gray-200 rounded w-3/4' />
            <div className='h-3 bg-gray-200 rounded w-1/2' />
          </div>
        </div>
      ))}
    </div>
  );

  // If only showing form (modal footer)
  if (!showCommentsList && showForm && currentUserId) {
    return (
      <div className={cn('', className)}>
        <CommentForm
          onSubmit={handleCreateComment}
          currentUserName={currentUserName}
          placeholder='Write a comment...'
          compact={compact}
        />
      </div>
    );
  }

  // If only showing comments list (modal content)
  if (showCommentsList && !showForm) {
    if (isLoading && comments.length === 0) {
      return (
        <div className={cn('space-y-4', className)}>
          <CommentSkeleton />
        </div>
      );
    }

    if (error && comments.length === 0) {
      return (
        <div className={cn('text-center py-8 space-y-3', className)}>
          <div className='text-sm text-destructive'>{error}</div>
          <Button variant='outline' size='sm' onClick={handleRefresh}>
            <RefreshCw className='w-3 h-3 mr-1' />
            Try Again
          </Button>
        </div>
      );
    }

    return (
      <div className={cn('space-y-4', className)}>
        {/* Comments List */}
        {comments.length === 0 ? (
          <div className='text-center py-8 space-y-2'>
            <MessageCircle className='w-12 h-12 mx-auto text-muted-foreground/50' />
            <div className='text-sm font-medium text-muted-foreground'>
              No comments yet
            </div>
            <div className='text-xs text-muted-foreground'>
              Be the first to share your thoughts about this memory
            </div>
          </div>
        ) : (
          <div className='space-y-3'>
            {/* Comments */}
            {displayedComments.map((comment) => (
              <div key={comment.commentId} className='group'>
                <Comment
                  comment={comment}
                  currentUserId={currentUserId}
                  isMemorialOwner={isMemorialOwner}
                  onEdit={handleEditComment}
                  onDelete={handleDeleteComment}
                />
              </div>
            ))}

            {/* Load More Button for Modal */}
            {isModal && hasMore && (
              <div className='flex justify-center pt-4'>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => fetchComments(true)}
                  disabled={isLoadingMore}
                  className='w-full max-w-xs'
                >
                  {isLoadingMore ? (
                    <>
                      <LoadingSpinner size={16} type='beat' />
                      <span className='ml-2'>Loading more...</span>
                    </>
                  ) : (
                    'Load more comments'
                  )}
                </Button>
              </div>
            )}

            {/* Loading more skeleton for modal */}
            {isModal && isLoadingMore && (
              <div className='pt-4'>
                <CommentSkeleton />
              </div>
            )}
          </div>
        )}

        {/* Error Display */}
        {error && comments.length > 0 && (
          <div className='text-sm text-destructive text-center py-2'>
            {error}
          </div>
        )}
      </div>
    );
  }

  // Normal mode (both comments and form)
  if (isLoading && comments.length === 0) {
    return (
      <div className={cn('flex items-center justify-center py-8', className)}>
        <LoadingSpinner size={20} type='beat' />
        <span className='ml-2 text-sm text-muted-foreground'>
          Loading comments...
        </span>
      </div>
    );
  }

  if (error && comments.length === 0) {
    return (
      <div className={cn('text-center py-8 space-y-3', className)}>
        <div className='text-sm text-destructive'>{error}</div>
        <Button variant='outline' size='sm' onClick={handleRefresh}>
          <RefreshCw className='w-3 h-3 mr-1' />
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Comments List */}
      {comments.length === 0 ? (
        <div className='text-center py-8 space-y-2'>
          <MessageCircle className='w-12 h-12 mx-auto text-muted-foreground/50' />
          <div className='text-sm font-medium text-muted-foreground'>
            No comments yet
          </div>
          <div className='text-xs text-muted-foreground'>
            Be the first to share your thoughts about this memory
          </div>
        </div>
      ) : (
        <div className='space-y-3'>
          {/* Show hidden count if applicable */}
          {hiddenCount > 0 && (
            <Button
              variant='ghost'
              size='sm'
              className='w-full h-auto p-2 text-sm text-muted-foreground hover:text-foreground'
              onClick={() => (window.location.href = `#comments-${mediaId}`)} // Placeholder for modal opening
            >
              <ChevronDown className='w-4 h-4 mr-1' />
              View {hiddenCount} more comment{hiddenCount === 1 ? '' : 's'}
            </Button>
          )}

          {/* Comments */}
          {displayedComments.map((comment) => (
            <div key={comment.commentId} className='group'>
              <Comment
                comment={comment}
                currentUserId={currentUserId}
                isMemorialOwner={isMemorialOwner}
                onEdit={handleEditComment}
                onDelete={handleDeleteComment}
              />
            </div>
          ))}

          {/* Load More Button */}
          {hasMore && !maxDisplayComments && (
            <div className='flex justify-center pt-2'>
              <Button
                variant='outline'
                size='sm'
                onClick={() => fetchComments(true)}
                disabled={isLoadingMore}
              >
                {isLoadingMore ? (
                  <>
                    <LoadingSpinner size={16} type='beat' />
                    <span className='ml-2'>Loading...</span>
                  </>
                ) : (
                  'Load more comments'
                )}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Comment Form */}
      {showForm && currentUserId && (
        <div className='border-t pt-4'>
          <CommentForm
            onSubmit={handleCreateComment}
            currentUserName={currentUserName}
            placeholder='Write a comment...'
            compact={compact}
          />
        </div>
      )}

      {/* Error Display */}
      {error && comments.length > 0 && (
        <div className='text-sm text-destructive text-center py-2'>{error}</div>
      )}
    </div>
  );
}

export default CommentsSection;
