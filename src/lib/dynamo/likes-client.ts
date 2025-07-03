import {
  QueryCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { BaseDynamoClient } from './dynamo-client';
import {
  LikeRecord,
  ToggleLikeParams,
  LikeToggleResult,
  GetLikesCountParams,
  HasUserLikedParams,
  GetLikesByMediaParams,
  PaginatedLikes,
} from './types/like.record';

export class DynamoLikesClient extends BaseDynamoClient {
  private tableName: string;

  constructor() {
    super();
    this.tableName = process.env.DYNAMO_LIKES_TABLE_NAME || 'Likes';
  }

  async toggleLike(params: ToggleLikeParams): Promise<LikeToggleResult> {
    const { memorialId, mediaId, userId, userFirstName, userLastName, userEmail } = params;
    const now = new Date().toISOString();

    try {
      // First check if the like already exists
      const existingLike = await this.getUserLike(memorialId, mediaId, userId);

      if (existingLike) {
        // Like exists - toggle its status
        const newStatus = existingLike.status === 'active' ? 'removed' : 'active';
        const updateExpression = newStatus === 'removed' 
          ? 'SET #status = :status, removedAt = :removedAt'
          : 'SET #status = :status REMOVE removedAt';
        
        const expressionAttributeValues = newStatus === 'removed'
          ? { ':status': newStatus, ':removedAt': now }
          : { ':status': newStatus };

        const response = await this.client.send(
          new UpdateCommand({
            TableName: this.tableName,
            Key: {
              LikePartitionKey: `LIKE#${memorialId}#${mediaId}`,
              LikeSortKey: `LIKE#${userId}`,
            },
            UpdateExpression: updateExpression,
            ExpressionAttributeNames: {
              '#status': 'status',
            },
            ExpressionAttributeValues: expressionAttributeValues,
            ReturnValues: 'ALL_NEW',
          })
        );

        const updatedLike = response.Attributes as LikeRecord;
        const newCount = await this.getLikesCount({ memorialId, mediaId });

        return {
          isLiked: updatedLike.status === 'active',
          newCount,
          likeRecord: updatedLike,
        };
      } else {
        // Like doesn't exist - create new like
        const likeRecord: LikeRecord = {
          memorialId,
          mediaId,
          userId,
          userFirstName,
          userLastName,
          userEmail,
          createdAt: now,
          status: 'active',
        };

        await this.client.send(
          new PutCommand({
            TableName: this.tableName,
            Item: {
              ...likeRecord,
              // DynamoDB composite keys
              LikePartitionKey: `LIKE#${memorialId}#${mediaId}`,
              LikeSortKey: `LIKE#${userId}`,
              // GSI keys for user queries
              UserPartitionKey: `USER#${userId}`,
              UserLikeSortKey: `LIKE#${now}#${memorialId}#${mediaId}`,
              // GSI keys for memorial activity
              MemorialPartitionKey: `MEMORIAL#${memorialId}`,
              MemorialLikeSortKey: `LIKE#${now}#${mediaId}#${userId}`,
            },
          })
        );

        const newCount = await this.getLikesCount({ memorialId, mediaId });

        return {
          isLiked: true,
          newCount,
          likeRecord,
        };
      }
    } catch (error) {
      console.error('DynamoDB Error toggling like:', error);
      throw error;
    }
  }

  async getLikesCount(params: GetLikesCountParams): Promise<number> {
    const { memorialId, mediaId } = params;

    try {
      const response = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'LikePartitionKey = :pk',
          FilterExpression: '#status = :activeStatus',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `LIKE#${memorialId}#${mediaId}`,
            ':activeStatus': 'active',
          },
          Select: 'COUNT',
        })
      );

      return response.Count || 0;
    } catch (error) {
      console.error('DynamoDB Error getting likes count:', error);
      throw error;
    }
  }

  async hasUserLiked(params: HasUserLikedParams): Promise<boolean> {
    const { memorialId, mediaId, userId } = params;

    try {
      const like = await this.getUserLike(memorialId, mediaId, userId);
      return like ? like.status === 'active' : false;
    } catch (error) {
      console.error('DynamoDB Error checking if user liked:', error);
      throw error;
    }
  }

  async getLikesByMedia(params: GetLikesByMediaParams): Promise<PaginatedLikes> {
    const { memorialId, mediaId, limit = 20, lastEvaluatedKey } = params;

    try {
      const response = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'LikePartitionKey = :pk',
          FilterExpression: '#status = :activeStatus',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `LIKE#${memorialId}#${mediaId}`,
            ':activeStatus': 'active',
          },
          Limit: limit,
          ExclusiveStartKey: lastEvaluatedKey ? { LikePartitionKey: lastEvaluatedKey } : undefined,
          ScanIndexForward: false, // Most recent first
        })
      );

      return {
        likes: (response.Items as LikeRecord[]) || [],
        lastEvaluatedKey: response.LastEvaluatedKey?.LikePartitionKey,
        totalCount: response.Count,
      };
    } catch (error) {
      console.error('DynamoDB Error getting likes by media:', error);
      throw error;
    }
  }

  // Helper method to get a user's like for a specific media item
  private async getUserLike(
    memorialId: string,
    mediaId: string,
    userId: string
  ): Promise<LikeRecord | null> {
    try {
      const response = await this.client.send(
        new GetCommand({
          TableName: this.tableName,
          Key: {
            LikePartitionKey: `LIKE#${memorialId}#${mediaId}`,
            LikeSortKey: `LIKE#${userId}`,
          },
        })
      );

      return (response.Item as LikeRecord) || null;
    } catch (error) {
      console.error('DynamoDB Error getting user like:', error);
      throw error;
    }
  }

  // Method to get all likes by a specific user (using GSI)
  async getLikesByUser(userId: string, limit = 50, lastEvaluatedKey?: string): Promise<LikeRecord[]> {
    try {
      const response = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'UserLikesIndex',
          KeyConditionExpression: 'UserPartitionKey = :pk AND begins_with(UserLikeSortKey, :sk)',
          FilterExpression: '#status = :activeStatus',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
            ':sk': 'LIKE#',
            ':activeStatus': 'active',
          },
          Limit: limit,
          ExclusiveStartKey: lastEvaluatedKey ? { UserPartitionKey: lastEvaluatedKey } : undefined,
          ScanIndexForward: false, // Most recent first
        })
      );

      return (response.Items as LikeRecord[]) || [];
    } catch (error) {
      console.error('DynamoDB Error getting likes by user:', error);
      throw error;
    }
  }

  // Bulk method to check like status for multiple media items for a user
  async getUserLikeStatusBulk(
    userId: string,
    mediaItems: Array<{ memorialId: string; mediaId: string }>
  ): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    try {
      // Execute all checks in parallel for better performance
      const promises = mediaItems.map(async ({ memorialId, mediaId }) => {
        const hasLiked = await this.hasUserLiked({ memorialId, mediaId, userId });
        const key = `${memorialId}#${mediaId}`;
        return { key, hasLiked };
      });

      const resolvedResults = await Promise.all(promises);
      
      resolvedResults.forEach(({ key, hasLiked }) => {
        results[key] = hasLiked;
      });

      return results;
    } catch (error) {
      console.error('DynamoDB Error getting bulk like status:', error);
      throw error;
    }
  }
}