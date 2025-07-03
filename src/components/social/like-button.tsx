'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Heart } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LikeButtonProps {
  memorialId: string;
  mediaId: string;
  initialLiked: boolean;
  initialCount: number;
  onCountChange?: (newCount: number) => void;
  compact?: boolean;
  className?: string;
}

export function LikeButton({
  memorialId,
  mediaId,
  initialLiked,
  initialCount,
  onCountChange,
  compact = false,
  className,
}: LikeButtonProps) {
  const [isLiked, setIsLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [isOptimistic, setIsOptimistic] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleLikeToggle = async () => {
    // Clear any previous errors
    setError(null);

    // Optimistic update
    const newLikedState = !isLiked;
    const newCount = newLikedState ? count + 1 : count - 1;
    
    setIsLiked(newLikedState);
    setCount(newCount);
    setIsOptimistic(true);
    onCountChange?.(newCount);

    startTransition(async () => {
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
        onCountChange?.(data.newCount);
        setIsOptimistic(false);
      } catch (err) {
        // Rollback optimistic update
        setIsLiked(initialLiked);
        setCount(initialCount);
        onCountChange?.(initialCount);
        setIsOptimistic(false);
        
        const errorMessage = err instanceof Error ? err.message : 'Failed to toggle like';
        setError(errorMessage);
        
        // Clear error after 3 seconds
        setTimeout(() => setError(null), 3000);
      }
    });
  };

  return (
    <div className={cn('relative', className)}>
      <Button
        variant="ghost"
        size={compact ? 'sm' : 'default'}
        onClick={handleLikeToggle}
        disabled={isPending}
        className={cn(
          'gap-1.5 transition-all duration-200 hover:bg-red-50 hover:text-red-600',
          compact ? 'h-8 px-2 text-xs' : 'h-9 px-3 text-sm',
          isLiked && 'text-red-600 bg-red-50',
          isOptimistic && 'opacity-75',
          error && 'text-red-500 border-red-200'
        )}
        aria-label={isLiked ? 'Unlike this memory' : 'Like this memory'}
        aria-pressed={isLiked}
      >
        <Heart
          className={cn(
            'transition-all duration-200',
            compact ? 'w-3 h-3' : 'w-4 h-4',
            isLiked && 'fill-current',
            // isPending && 'animate-pulse',
            // Heart bounce animation when liked
            // isLiked && !isPending && 'animate-pulse'
          )}
        />
        <span
          className={cn(
            'font-medium transition-all duration-200',
            compact ? 'text-xs' : 'text-sm'
          )}
        >
          {count}
        </span>
      </Button>

      {/* Error tooltip */}
      {error && (
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-red-600 text-white text-xs rounded shadow-lg whitespace-nowrap z-50">
          {error}
          <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-red-600" />
        </div>
      )}
    </div>
  );
}

export default LikeButton;