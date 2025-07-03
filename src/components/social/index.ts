// Export all social components for easy importing
export { LikeButton } from './like-button';
export { SocialStats } from './social-stats';
export { Comment } from './comment';
export { CommentForm } from './comment-form';
export { CommentsSection } from './comments-section';

// Re-export hooks
export { useLikeToggle } from '@/hooks/use-like-toggle';
export { useComments } from '@/hooks/use-comments';
export { useSocialData } from '@/hooks/use-social-data';

// Export types
export type { LikeToggleResult } from '@/hooks/use-like-toggle';
export type {
  CreateCommentParams,
  UpdateCommentParams,
} from '@/hooks/use-comments';
export type { SocialData } from '@/hooks/use-social-data';
