'use client';

import { useState, useCallback } from 'react';

export interface LikeToggleResult {
  isLiked: boolean;
  newCount: number;
  action: 'liked' | 'unliked';
}

export interface UseLikeToggleOptions {
  memorialId: string;
  mediaId: string;
  initialLiked: boolean;
  initialCount: number;
  onSuccess?: (result: LikeToggleResult) => void;
  onError?: (error: Error) => void;
}

export function useLikeToggle({
  memorialId,
  mediaId,
  initialLiked,
  initialCount,
  onSuccess,
  onError,
}: UseLikeToggleOptions) {
  const [isLiked, setIsLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleLike = useCallback(async () => {
    if (isLoading) return;

    // Clear previous errors
    setError(null);

    // Optimistic update
    const newLikedState = !isLiked;
    const newCount = newLikedState ? count + 1 : count - 1;
    
    setIsLiked(newLikedState);
    setCount(newCount);
    setIsLoading(true);

    try {
      const response = await fetch(
        `/api/likes/${memorialId}/${mediaId}/toggle`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to toggle like');
      }

      const data = await response.json();
      
      // Update with server response
      setIsLiked(data.isLiked);
      setCount(data.newCount);

      const result: LikeToggleResult = {
        isLiked: data.isLiked,
        newCount: data.newCount,
        action: data.action,
      };

      onSuccess?.(result);
    } catch (err) {
      // Rollback optimistic update
      setIsLiked(initialLiked);
      setCount(initialCount);
      
      const error = err instanceof Error ? err : new Error('Failed to toggle like');
      setError(error.message);
      onError?.(error);
    } finally {
      setIsLoading(false);
    }
  }, [
    memorialId,
    mediaId,
    isLiked,
    count,
    initialLiked,
    initialCount,
    isLoading,
    onSuccess,
    onError,
  ]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    isLiked,
    count,
    isLoading,
    error,
    toggleLike,
    clearError,
  };
}

export default useLikeToggle;