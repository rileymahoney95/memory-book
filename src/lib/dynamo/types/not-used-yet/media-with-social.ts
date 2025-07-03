/** NOT USED YET
 * 
 * 
 * Media with Social Data - Enhanced media records with social interactions
 * 
 * DATABASE SETUP REQUIREMENTS:
 * This file extends the existing MediaRecord with social interaction data.
 * 
 * EXISTING MEDIA TABLE:
 * The existing media table should already be set up. If not, ensure:
 * - Table Name: Media (or your naming convention)
 * - Partition Key: "memorialId" (String)
 * - Sort Key: "mediaId" (String)
 * 
 * SOCIAL TABLES REQUIRED:
 * Before using these enhanced types, ensure you have set up:
 * 1. Comments table (see comment.record.ts for setup instructions)
 * 2. Likes table (see like.record.ts for setup instructions)
 * 
 * DATA AGGREGATION STRATEGY:
 * The MediaRecordWithSocial interface combines data from multiple tables:
 * 
 * 1. REAL-TIME AGGREGATION (Recommended for low-traffic):
 *    - Query media table for basic media data
 *    - Query comments/likes tables for social counts
 *    - Combine results in application code
 * 
 * 2. CACHED AGGREGATION (Recommended for high-traffic):
 *    - Add social count fields to existing media records
 *    - Update counts via DynamoDB Streams or application logic
 *    - Periodic reconciliation to ensure accuracy
 * 
 * CACHING TABLE SETUP (Optional - for high-traffic scenarios):
 * Table Name: SocialCounts
 * 
 * PRIMARY TABLE CONFIGURATION:
 * - Partition Key (PK): "SocialCountPartitionKey" (String)
 *   Format: "SOCIAL_COUNT#{memorialId}#{mediaId}"
 *   Example: "SOCIAL_COUNT#memorial_123#media_456"
 * 
 * - Sort Key (SK): "SocialCountSortKey" (String)
 *   Format: "COUNTS" (static value)
 * 
 * CACHED RECORD STRUCTURE:
 * {
 *   "PK": "SOCIAL_COUNT#memorial_123#media_456",
 *   "SK": "COUNTS",
 *   "memorialId": "memorial_123",
 *   "mediaId": "media_456",
 *   "likesCount": 42,
 *   "commentsCount": 15,
 *   "lastUpdated": "2024-01-15T10:30:00Z",
 *   "version": 1
 * }
 * 
 * CAPACITY SETTINGS:
 * - Billing Mode: On-demand (recommended)
 * - If Provisioned: Start with 5 RCU/5 WCU (mostly read operations)
 * 
 * UPDATE PATTERNS:
 * - Increment/decrement counts atomically using UpdateExpression
 * - Use conditional writes to prevent race conditions
 * - Implement eventual consistency reconciliation
 */

import { MediaRecord } from '../media.record';
import { CommentRecord } from '../comment.record';
import { LikeRecord } from '../like.record';

// Enhanced media record that includes social interaction data
export interface MediaRecordWithSocial extends MediaRecord {
  // Social interaction counts
  likesCount: number;
  commentsCount: number;
  
  // Current user's interaction status
  userHasLiked: boolean;
  userComment?: CommentRecord; // User's own comment if they have one
  
  // Preview data for UI
  recentComments?: CommentRecord[]; // Most recent 2-3 comments
  recentLikes?: LikeRecord[]; // Most recent likes for "John and 5 others"
  
  // Social metadata
  lastSocialActivityAt?: string; // ISO timestamp of most recent like/comment
  socialEngagementScore?: number; // Calculated engagement metric
}

// Parameters for fetching media with social data
export interface GetMediaWithSocialParams {
  memorialId: string;
  mediaIds?: string[]; // If not provided, gets all media
  userId?: string; // To determine user interaction status
  includeRecentComments?: boolean;
  includeRecentLikes?: boolean;
  recentCommentsLimit?: number;
  recentLikesLimit?: number;
  sortBy?: 'createdAt' | 'lastActivity' | 'engagement';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  lastEvaluatedKey?: string;
}

// Result of fetching media with social data
export interface GetMediaWithSocialResult {
  media: MediaRecordWithSocial[];
  lastEvaluatedKey?: string;
  totalCount?: number;
  socialSummary?: {
    totalLikes: number;
    totalComments: number;
    mostEngagedMedia: string; // mediaId
    recentActivity: string; // ISO timestamp
  };
}

// Bulk social data update (for efficient cache updates)
export interface BulkSocialUpdate {
  mediaId: string;
  likesCountDelta: number; // +1 or -1
  commentsCountDelta: number; // +1 or -1
  userHasLikedUpdate?: boolean;
  newComment?: CommentRecord;
  removedCommentId?: string;
  newLike?: LikeRecord;
  removedLikeUserId?: string;
}

// Social interaction event for real-time updates
export interface SocialInteractionEvent {
  type: 'like_added' | 'like_removed' | 'comment_added' | 'comment_updated' | 'comment_deleted';
  memorialId: string;
  mediaId: string;
  userId: string;
  userName: string;
  timestamp: string;
  data?: {
    commentId?: string;
    commentContent?: string;
    likeRecord?: LikeRecord;
    commentRecord?: CommentRecord;
  };
}