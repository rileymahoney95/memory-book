/**
 * DynamoDB Table Setup Instructions for Likes
 * 
 * Table Name: Likes (or follow your naming convention)
 * 
 * PRIMARY TABLE CONFIGURATION:
 * - Partition Key (PK): "LikePartitionKey" (String)
 *   Format: "LIKE#{memorialId}#{mediaId}"
 *   Example: "LIKE#memorial_123#media_456"
 * 
 * - Sort Key (SK): "LikeSortKey" (String)
 *   Format: "LIKE#{userId}"
 *   Example: "LIKE#google_1234567890"
 * 
 * GLOBAL SECONDARY INDEX (GSI1) - User Likes Index:
 * - GSI Name: "UserLikesIndex"
 * - Partition Key: "UserPartitionKey" (String)
 *   Format: "USER#{userId}"
 *   Example: "USER#google_1234567890"
 * 
 * - Sort Key: "UserLikeSortKey" (String)
 *   Format: "LIKE#{createdAt}#{memorialId}#{mediaId}"
 *   Example: "LIKE#2024-01-15T10:30:00Z#memorial_123#media_456"
 * 
 * GLOBAL SECONDARY INDEX (GSI2) - Memorial Likes Index:
 * - GSI Name: "MemorialLikesIndex"
 * - Partition Key: "MemorialPartitionKey" (String)
 *   Format: "MEMORIAL#{memorialId}"
 *   Example: "MEMORIAL#memorial_123"
 * 
 * - Sort Key: "MemorialLikeSortKey" (String)
 *   Format: "LIKE#{createdAt}#{mediaId}#{userId}"
 *   Example: "LIKE#2024-01-15T10:30:00Z#media_456#google_1234567890"
 * 
 * CAPACITY SETTINGS:
 * - Billing Mode: On-demand (recommended) or Provisioned
 * - If Provisioned: Start with 10 RCU/10 WCU for table and GSIs
 *   (Likes typically have higher read/write volume than comments)
 * 
 * ADDITIONAL ATTRIBUTES (will be added automatically):
 * - All other fields from LikeRecord interface below
 * - These don't need to be defined in the console, DynamoDB is schemaless
 * 
 * QUERY PATTERNS SUPPORTED:
 * 1. Get all likes for a media item: Query by PK
 * 2. Check if user liked a media item: Query by PK + SK
 * 3. Get all likes by a user: Query GSI1 by UserPartitionKey
 * 4. Get recent likes in a memorial: Query GSI2 by MemorialPartitionKey
 * 5. Count likes for a media item: Query by PK with Select=COUNT
 * 
 * IMPORTANT NOTES:
 * - This design ensures one like per user per media item (enforced by SK)
 * - Toggle like behavior: Create record to like, update status to 'removed' to unlike
 * - Soft delete pattern maintains like history while preventing re-likes
 */

export interface LikeRecord {
  // Primary Key (DynamoDB: memorialId + mediaId + userId)
  memorialId: string;
  mediaId: string;
  userId: string; // DynamoDB sort key component - From NextAuth session
  
  // Attribution
  userFirstName: string;
  userLastName: string;
  userEmail: string;
  
  // Timestamps
  createdAt: string; // ISO timestamp
  
  // Status
  status: 'active' | 'removed';
  
  // Deletion tracking
  removedAt?: string;
}

// Support types for API operations
export interface ToggleLikeParams {
  memorialId: string;
  mediaId: string;
  userId: string;
  userFirstName: string;
  userLastName: string;
  userEmail: string;
}

export interface LikeToggleResult {
  isLiked: boolean;
  newCount: number;
  likeRecord?: LikeRecord;
}

export interface GetLikesCountParams {
  memorialId: string;
  mediaId: string;
}

export interface HasUserLikedParams {
  memorialId: string;
  mediaId: string;
  userId: string;
}

export interface GetLikesByMediaParams {
  memorialId: string;
  mediaId: string;
  limit?: number;
  lastEvaluatedKey?: string;
}

export interface PaginatedLikes {
  likes: LikeRecord[];
  lastEvaluatedKey?: string;
  totalCount?: number;
}