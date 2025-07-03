'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Send, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CommentFormProps {
  onSubmit: (content: string) => Promise<void>;
  placeholder?: string;
  currentUserName?: string;
  maxLength?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  compact?: boolean;
}

function getUserInitials(name?: string): string {
  if (!name) return 'YO'; // "You"
  
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  
  return name.slice(0, 2).toUpperCase();
}

export function CommentForm({
  onSubmit,
  placeholder = 'Write a comment...',
  currentUserName,
  maxLength = 1000,
  disabled = false,
  autoFocus = false,
  className,
  compact = false,
}: CommentFormProps) {
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    
    const trimmedContent = content.trim();
    if (!trimmedContent || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await onSubmit(trimmedContent);
      setContent('');
      
      // Auto-resize textarea back to initial height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to post comment';
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    setError(null);

    // Auto-resize textarea
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  };

  const canSubmit = content.trim().length > 0 && !isSubmitting && !disabled;
  const charactersLeft = maxLength - content.length;

  if (compact) {
    return (
      <form onSubmit={handleSubmit} className={cn('space-y-2', className)}>
        <div className="flex gap-2">
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="min-h-[40px] resize-none flex-1"
            maxLength={maxLength}
            disabled={disabled || isSubmitting}
          />
          <Button
            type="submit"
            size="sm"
            disabled={!canSubmit}
            className="self-end h-10 px-3"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span className="sr-only">Post comment</span>
          </Button>
        </div>

        {error && (
          <div className="text-sm text-destructive">{error}</div>
        )}

        <div className="flex justify-between items-center text-xs text-muted-foreground">
          <span>Press Ctrl+Enter to submit</span>
          {charactersLeft < 100 && (
            <span className={charactersLeft < 0 ? 'text-destructive' : ''}>
              {charactersLeft} characters left
            </span>
          )}
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={cn('space-y-3', className)}>
      <div className="flex gap-3">
        <Avatar className="w-8 h-8 flex-shrink-0">
          <AvatarFallback className="text-xs bg-muted">
            {getUserInitials(currentUserName)}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 space-y-2">
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="min-h-[80px] resize-none"
            maxLength={maxLength}
            disabled={disabled || isSubmitting}
          />

          <div className="flex justify-between items-center">
            <div className="text-xs text-muted-foreground">
              Press Ctrl+Enter to submit
            </div>
            
            <div className="flex items-center gap-3">
              {charactersLeft < 100 && (
                <span className={cn(
                  'text-xs',
                  charactersLeft < 0 ? 'text-destructive' : 'text-muted-foreground'
                )}>
                  {charactersLeft} left
                </span>
              )}
              
              <Button
                type="submit"
                disabled={!canSubmit}
                className="h-8 px-3"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                    Posting...
                  </>
                ) : (
                  <>
                    <Send className="w-3 h-3 mr-1" />
                    Comment
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="ml-11 text-sm text-destructive bg-destructive/10 p-2 rounded border border-destructive/20">
          {error}
        </div>
      )}
    </form>
  );
}

export default CommentForm;