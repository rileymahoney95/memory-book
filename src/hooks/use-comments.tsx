'use client';

import { useState, useCallback, useEffect } from 'react';
import { CommentRecord } from '@/lib/dynamo/types/comment.record';

export interface UseCommentsOptions {
  memorialId: string;
  mediaId: string;
  initialComments?: CommentRecord[];
  autoLoad?: boolean;
  pageSize?: number;
  onCommentsChange?: (count: number) => void;
}

export interface CreateCommentParams {
  content: string;
}

export interface UpdateCommentParams {
  commentId: string;
  content: string;
}

export function useComments({
  memorialId,
  mediaId,
  initialComments = [],
  autoLoad = true,
  pageSize = 20,
  onCommentsChange,
}: UseCommentsOptions) {
  const [comments, setComments] = useState<CommentRecord[]>(initialComments);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [lastEvaluatedKey, setLastEvaluatedKey] = useState<
    string | undefined
  >();
  const [error, setError] = useState<string | null>(null);

  // Notify parent of comment count changes
  useEffect(() => {
    onCommentsChange?.(comments.length);
  }, [comments.length, onCommentsChange]);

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
        url.searchParams.set('limit', pageSize.toString());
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
    [memorialId, mediaId, lastEvaluatedKey, pageSize]
  );

  const createComment = useCallback(
    async (params: CreateCommentParams): Promise<CommentRecord> => {
      try {
        const response = await fetch(`/api/comments/${memorialId}/${mediaId}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(params),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to post comment');
        }

        const data = await response.json();
        const newComment = data.comment;

        // Add new comment to the beginning of the list
        setComments((prev) => [newComment, ...prev]);

        return newComment;
      } catch (error) {
        throw error;
      }
    },
    [memorialId, mediaId]
  );

  const updateComment = useCallback(
    async (params: UpdateCommentParams): Promise<CommentRecord> => {
      try {
        const response = await fetch(
          `/api/comments/${memorialId}/${mediaId}/${params.commentId}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              content: params.content,
            }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update comment');
        }

        const data = await response.json();
        const updatedComment = data.comment;

        // Update the comment in the list
        setComments((prev) =>
          prev.map((comment) =>
            comment.commentId === params.commentId ? updatedComment : comment
          )
        );

        return updatedComment;
      } catch (error) {
        throw error;
      }
    },
    [memorialId, mediaId]
  );

  const deleteComment = useCallback(
    async (commentId: string): Promise<void> => {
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
    },
    [memorialId, mediaId]
  );

  const loadMore = useCallback(() => {
    if (hasMore && !isLoadingMore && !isLoading) {
      fetchComments(true);
    }
  }, [hasMore, isLoadingMore, isLoading, fetchComments]);

  const refresh = useCallback(() => {
    setLastEvaluatedKey(undefined);
    fetchComments(false);
  }, [fetchComments]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Auto-load comments if no initial comments and autoLoad is true
  useEffect(() => {
    if (autoLoad && initialComments.length === 0) {
      fetchComments(false);
    }
  }, [autoLoad, initialComments.length, fetchComments]);

  return {
    comments,
    isLoading,
    isLoadingMore,
    hasMore,
    error,
    createComment,
    updateComment,
    deleteComment,
    loadMore,
    refresh,
    clearError,
  };
}

export default useComments;
