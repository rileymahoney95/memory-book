/**
 * DynamoDB Table Setup Instructions for Comments
 * 
 * Table Name: Comments (or follow your naming convention)
 * 
 * PRIMARY TABLE CONFIGURATION:
 * - Partition Key (PK): "CommentPartitionKey" (String)
 *   Format: "COMMENT#{memorialId}#{mediaId}"
 *   Example: "COMMENT#memorial_123#media_456"
 * 
 * - Sort Key (SK): "CommentSortKey" (String)  
 *   Format: "COMMENT#{commentId}"
 *   Example: "COMMENT#550e8400-e29b-41d4-a716-446655440000"
 * 
 * GLOBAL SECONDARY INDEX (GSI1) - User Comments Index:
 * - GSI Name: "UserCommentsIndex"
 * - Partition Key: "UserPartitionKey" (String)
 *   Format: "USER#{userId}"
 *   Example: "USER#google_1234567890"
 * 
 * - Sort Key: "UserCommentSortKey" (String)
 *   Format: "COMMENT#{commentId}#{createdAt}"
 *   Example: "COMMENT#550e8400-e29b-41d4-a716-446655440000#2024-01-15T10:30:00Z"
 * 
 * GLOBAL SECONDARY INDEX (GSI2) - Memorial Activity Index:
 * - GSI Name: "MemorialActivityIndex"
 * - Partition Key: "MemorialPartitionKey" (String)
 *   Format: "MEMORIAL#{memorialId}"
 *   Example: "MEMORIAL#memorial_123"
 * 
 * - Sort Key: "ActivitySortKey" (String)
 *   Format: "COMMENT#{createdAt}#{commentId}"
 *   Example: "COMMENT#2024-01-15T10:30:00Z#550e8400-e29b-41d4-a716-446655440000"
 * 
 * CAPACITY SETTINGS:
 * - Billing Mode: On-demand (recommended) or Provisioned
 * - If Provisioned: Start with 5 RCU/5 WCU for table and GSIs
 * 
 * ADDITIONAL ATTRIBUTES (will be added automatically):
 * - All other fields from CommentRecord interface below
 * - These don't need to be defined in the console, DynamoDB is schemaless
 * 
 * QUERY PATTERNS SUPPORTED:
 * 1. Get all comments for a media item: Query by PK
 * 2. Get all comments by a user: Query GSI1 by UserPartitionKey
 * 3. Get recent activity in a memorial: Query GSI2 by MemorialPartitionKey
 * 4. Get a specific comment: Query by PK + SK
 */

export interface CommentRecord {
  // Primary Key (DynamoDB: memorialId + mediaId + commentId)
  memorialId: string;
  mediaId: string;
  commentId: string; // UUID v4 - DynamoDB sort key component

  // Content
  content: string; // Max 1000 characters
  
  // Attribution
  userId: string; // From NextAuth session
  userFirstName: string;
  userLastName: string;
  userEmail: string;
  
  // Timestamps
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  
  // Status
  status: 'active' | 'deleted' | 'flagged';
  
  // Metadata
  editHistory?: EditHistoryEntry[];
  
  // Deletion tracking
  deletedAt?: string;
}

export interface EditHistoryEntry {
  editedAt: string; // ISO timestamp
  previousContent: string;
  editReason?: string;
}

// Support types for API operations
export interface CreateCommentParams {
  memorialId: string;
  mediaId: string;
  content: string;
  userId: string;
  userFirstName: string;
  userLastName: string;
  userEmail: string;
}

export interface UpdateCommentParams {
  memorialId: string;
  mediaId: string;
  commentId: string;
  content: string;
  userId: string; // For authorization
  editReason?: string;
}

export interface DeleteCommentParams {
  memorialId: string;
  mediaId: string;
  commentId: string;
  userId: string; // For authorization
}

export interface GetCommentsParams {
  memorialId: string;
  mediaId: string;
  limit?: number;
  lastEvaluatedKey?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface GetUserCommentsParams {
  userId: string;
  limit?: number;
  lastEvaluatedKey?: string;
}

export interface PaginatedComments {
  comments: CommentRecord[];
  lastEvaluatedKey?: string;
  totalCount?: number;
}