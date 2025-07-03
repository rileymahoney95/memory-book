'use client';

import { useState, useCallback, useEffect } from 'react';
import { CommentRecord } from '@/lib/dynamo/types/comment.record';
import { LikeRecord } from '@/lib/dynamo/types/like.record';

export interface SocialData {
  likesCount: number;
  commentsCount: number;
  userHasLiked: boolean;
  recentComments?: CommentRecord[];
  recentLikes?: LikeRecord[];
}

export interface UseSocialDataOptions {
  memorialId: string;
  mediaId: string;
  initialData?: Partial<SocialData>;
  includeRecentComments?: boolean;
  includeRecentLikes?: boolean;
  autoLoad?: boolean;
}

export function useSocialData({
  memorialId,
  mediaId,
  initialData,
  includeRecentComments = false,
  includeRecentLikes = false,
  autoLoad = true,
}: UseSocialDataOptions) {
  const [socialData, setSocialData] = useState<SocialData>({
    likesCount: initialData?.likesCount ?? 0,
    commentsCount: initialData?.commentsCount ?? 0,
    userHasLiked: initialData?.userHasLiked ?? false,
    recentComments: initialData?.recentComments,
    recentLikes: initialData?.recentLikes,
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSocialData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Fetch likes data
      const likesUrl = new URL(`/api/likes/${memorialId}/${mediaId}`, window.location.origin);
      if (includeRecentLikes) {
        likesUrl.searchParams.set('includeRecentLikes', 'true');
        likesUrl.searchParams.set('limit', '5');
      }

      const likesResponse = await fetch(likesUrl);
      if (!likesResponse.ok) {
        throw new Error('Failed to fetch likes data');
      }
      const likesData = await likesResponse.json();

      // Fetch comments data
      const commentsUrl = new URL(`/api/comments/${memorialId}/${mediaId}`, window.location.origin);
      commentsUrl.searchParams.set('limit', includeRecentComments ? '3' : '1');
      commentsUrl.searchParams.set('sortOrder', 'desc');

      const commentsResponse = await fetch(commentsUrl);
      if (!commentsResponse.ok) {
        throw new Error('Failed to fetch comments data');
      }
      const commentsData = await commentsResponse.json();

      setSocialData({
        likesCount: likesData.likesCount,
        commentsCount: commentsData.comments.length,
        userHasLiked: likesData.userHasLiked,
        recentComments: includeRecentComments ? commentsData.comments : undefined,
        recentLikes: includeRecentLikes ? likesData.recentLikes : undefined,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load social data';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [memorialId, mediaId, includeRecentComments, includeRecentLikes]);

  const updateLikeData = useCallback((isLiked: boolean, newCount: number) => {
    setSocialData(prev => ({
      ...prev,
      userHasLiked: isLiked,
      likesCount: newCount,
    }));
  }, []);

  const updateCommentsCount = useCallback((newCount: number) => {
    setSocialData(prev => ({
      ...prev,
      commentsCount: newCount,
    }));
  }, []);

  const addComment = useCallback((comment: CommentRecord) => {
    setSocialData(prev => ({
      ...prev,
      commentsCount: prev.commentsCount + 1,
      recentComments: prev.recentComments 
        ? [comment, ...prev.recentComments.slice(0, 2)]
        : [comment],
    }));
  }, []);

  const removeComment = useCallback((commentId: string) => {
    setSocialData(prev => ({
      ...prev,
      commentsCount: Math.max(0, prev.commentsCount - 1),
      recentComments: prev.recentComments
        ? prev.recentComments.filter(c => c.commentId !== commentId)
        : undefined,
    }));
  }, []);

  const updateComment = useCallback((updatedComment: CommentRecord) => {
    setSocialData(prev => ({
      ...prev,
      recentComments: prev.recentComments
        ? prev.recentComments.map(c => 
            c.commentId === updatedComment.commentId ? updatedComment : c
          )
        : undefined,
    }));
  }, []);

  const refresh = useCallback(() => {
    fetchSocialData();
  }, [fetchSocialData]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Auto-load social data if needed
  useEffect(() => {
    if (autoLoad && !initialData) {
      fetchSocialData();
    }
  }, [autoLoad, initialData, fetchSocialData]);

  return {
    socialData,
    isLoading,
    error,
    updateLikeData,
    updateCommentsCount,
    addComment,
    removeComment,
    updateComment,
    refresh,
    clearError,
  };
}

export default useSocialData;