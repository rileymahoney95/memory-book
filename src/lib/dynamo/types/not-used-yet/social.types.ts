/** NOT USED
 * 
 * 
 * 
 * Social Types - Supporting interfaces for likes and comments system
 * 
 * DATABASE SETUP REQUIREMENTS:
 * This file contains helper types and utilities for the social features.
 * Before using these types, ensure you have set up the following DynamoDB tables:
 * 
 * 1. Comments table (see comment.record.ts for setup instructions)
 * 2. Likes table (see like.record.ts for setup instructions)
 * 
 * OPTIONAL SINGLE-TABLE DESIGN:
 * Alternatively, you can use a single table design where all social records 
 * are stored in one table with the following structure:
 * 
 * Table Name: Social
 * 
 * PRIMARY TABLE CONFIGURATION:
 * - Partition Key (PK): "SocialPartitionKey" (String)
 *   Format: "SOCIAL#{memorialId}#{mediaId}"
 *   Example: "SOCIAL#memorial_123#media_456"
 * 
 * - Sort Key (SK): "SocialSortKey" (String)
 *   Format: "COMMENT#{commentId}" OR "LIKE#{userId}"
 *   Example: "COMMENT#550e8400-e29b-41d4-a716-446655440000"
 *   Example: "LIKE#google_1234567890"
 * 
 * GLOBAL SECONDARY INDEX (GSI1) - User Social Activity:
 * - GSI Name: "UserSocialIndex"
 * - Partition Key: "UserPartitionKey" (String)
 *   Format: "USER#{userId}"
 * - Sort Key: "UserSocialSortKey" (String)
 *   Format: "COMMENT#{createdAt}#{commentId}" OR "LIKE#{createdAt}#{memorialId}#{mediaId}"
 * 
 * GLOBAL SECONDARY INDEX (GSI2) - Memorial Social Activity:
 * - GSI Name: "MemorialSocialIndex"
 * - Partition Key: "MemorialPartitionKey" (String)
 *   Format: "MEMORIAL#{memorialId}"
 * - Sort Key: "MemorialSocialSortKey" (String)
 *   Format: "COMMENT#{createdAt}#{commentId}" OR "LIKE#{createdAt}#{mediaId}#{userId}"
 * 
 * RECORD TYPE DISCRIMINATION:
 * - Add a "recordType" attribute: "COMMENT" or "LIKE"
 * - This allows filtering and proper type handling in queries
 * 
 * CAPACITY SETTINGS:
 * - Billing Mode: On-demand (recommended)
 * - If Provisioned: Start with 15 RCU/15 WCU for table and GSIs
 */

import { CommentRecord } from '../comment.record';
import { LikeRecord } from '../like.record';

// Enhanced media record with social data
export interface MediaWithSocialData {
  // Include all MediaRecord fields via intersection
  memorialId: string;
  mediaId: string;
  uuid: string;
  contentType: string;
  fileSize: number;
  mediaType: string;
  originalFileName: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  s3Key: string;
  status: 'public' | 'private' | 'deleted';
  caption?: string;
  uploadedByUserId: string;
  contributorFirstName?: string;
  contributorLastName?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  tags?: string[];
  width?: number;
  height?: number;
  duration?: number;
  thumbnailKey?: string;
  processedKey?: string;
  metadata?: Record<string, unknown>;
  deletedAt?: string;
  
  // Social data additions
  likesCount: number;
  commentsCount: number;
  userHasLiked: boolean; // For current user
  recentComments?: CommentRecord[]; // Most recent 2-3 comments for preview
  recentLikes?: LikeRecord[]; // Most recent likes for "John and 5 others liked this"
}

// Social interaction summary
export interface SocialInteractionSummary {
  mediaId: string;
  likesCount: number;
  commentsCount: number;
  lastActivityAt: string; // ISO timestamp of most recent like/comment
  topContributors: SocialContributor[]; // Most active commenters/likers
}

export interface SocialContributor {
  userId: string;
  firstName: string;
  lastName: string;
  interactionCount: number; // Total likes + comments
  lastActivityAt: string;
}

// Bulk operations for efficiency
export interface BulkSocialDataParams {
  memorialId: string;
  mediaIds: string[];
  userId?: string; // To determine userHasLiked status
  includeRecentComments?: boolean;
  includeRecentLikes?: boolean;
  recentCommentsLimit?: number;
  recentLikesLimit?: number;
}

export interface BulkSocialDataResult {
  socialData: Record<string, {
    likesCount: number;
    commentsCount: number;
    userHasLiked: boolean;
    recentComments?: CommentRecord[];
    recentLikes?: LikeRecord[];
  }>;
}

// Database query patterns for DynamoDB
export interface SocialQueryPatterns {
  // Comments: PK="COMMENT#{memorialId}#{mediaId}", SK="COMMENT#{commentId}"
  commentsPartitionKey: (memorialId: string, mediaId: string) => string;
  commentsSortKey: (commentId: string) => string;
  
  // Likes: PK="LIKE#{memorialId}#{mediaId}", SK="LIKE#{userId}"
  likesPartitionKey: (memorialId: string, mediaId: string) => string;
  likesSortKey: (userId: string) => string;
  
  // GSI for user queries: PK="USER#{userId}", SK="COMMENT#{commentId}" or "LIKE#{memorialId}#{mediaId}"
  userPartitionKey: (userId: string) => string;
  userCommentSortKey: (commentId: string) => string;
  userLikeSortKey: (memorialId: string, mediaId: string) => string;
}

// Implementation of query patterns
export const socialQueryPatterns: SocialQueryPatterns = {
  commentsPartitionKey: (memorialId: string, mediaId: string) => 
    `COMMENT#${memorialId}#${mediaId}`,
  commentsSortKey: (commentId: string) => 
    `COMMENT#${commentId}`,
  
  likesPartitionKey: (memorialId: string, mediaId: string) => 
    `LIKE#${memorialId}#${mediaId}`,
  likesSortKey: (userId: string) => 
    `LIKE#${userId}`,
  
  userPartitionKey: (userId: string) => 
    `USER#${userId}`,
  userCommentSortKey: (commentId: string) => 
    `COMMENT#${commentId}`,
  userLikeSortKey: (memorialId: string, mediaId: string) => 
    `LIKE#${memorialId}#${mediaId}`,
};

// Validation constraints
export const socialValidationRules = {
  comment: {
    maxLength: 1000,
    minLength: 1,
    allowedCharacters: /^[\s\S]*$/, // Allow all characters including newlines
  },
  user: {
    maxNameLength: 100,
    minNameLength: 1,
    emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  pagination: {
    maxLimit: 100,
    defaultLimit: 20,
  },
};

// Error types specific to social features
export interface SocialError {
  code: 'COMMENT_TOO_LONG' | 'COMMENT_NOT_FOUND' | 'LIKE_ALREADY_EXISTS' | 'UNAUTHORIZED' | 'INVALID_USER' | 'MEMORIAL_NOT_FOUND' | 'MEDIA_NOT_FOUND';
  message: string;
  field?: string;
  details?: Record<string, unknown>;
}