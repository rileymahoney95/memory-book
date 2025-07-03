import {
  QueryCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import { BaseDynamoClient } from './dynamo-client';
import {
  CommentRecord,
  CreateCommentParams,
  UpdateCommentParams,
  DeleteCommentParams,
  GetCommentsParams,
  GetUserCommentsParams,
  PaginatedComments,
  EditHistoryEntry,
} from './types/comment.record';

export class DynamoCommentsClient extends BaseDynamoClient {
  private tableName: string;

  constructor() {
    super();
    this.tableName = process.env.DYNAMO_COMMENTS_TABLE_NAME || 'Comments';
  }

  async createComment(params: CreateCommentParams): Promise<CommentRecord> {
    const commentId = crypto.randomUUID();
    const now = new Date().toISOString();

    const record: CommentRecord = {
      memorialId: params.memorialId,
      mediaId: params.mediaId,
      commentId,
      content: params.content,
      userId: params.userId,
      userFirstName: params.userFirstName,
      userLastName: params.userLastName,
      userEmail: params.userEmail,
      createdAt: now,
      updatedAt: now,
      status: 'active',
    };

    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            ...record,
            // DynamoDB composite keys
            CommentPartitionKey: `COMMENT#${params.memorialId}#${params.mediaId}`,
            CommentSortKey: `COMMENT#${commentId}`,
            // GSI keys for user queries
            UserPartitionKey: `USER#${params.userId}`,
            UserCommentSortKey: `COMMENT#${commentId}#${now}`,
            // GSI keys for memorial activity
            MemorialPartitionKey: `MEMORIAL#${params.memorialId}`,
            ActivitySortKey: `COMMENT#${now}#${commentId}`,
          },
        })
      );

      return record;
    } catch (error) {
      console.error('DynamoDB Error creating comment:', error);
      throw error;
    }
  }

  async getCommentsByMedia(
    params: GetCommentsParams
  ): Promise<PaginatedComments> {
    const {
      memorialId,
      mediaId,
      limit = 20,
      lastEvaluatedKey,
      sortOrder = 'desc',
    } = params;

    try {
      const response = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'CommentPartitionKey = :pk',
          FilterExpression: '#status = :activeStatus',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `COMMENT#${memorialId}#${mediaId}`,
            ':activeStatus': 'active',
          },
          Limit: limit,
          ExclusiveStartKey: lastEvaluatedKey
            ? { CommentPartitionKey: lastEvaluatedKey }
            : undefined,
          ScanIndexForward: sortOrder === 'asc',
        })
      );

      // Sort comments by createdAt timestamp
      const comments = (response.Items as CommentRecord[]) || [];
      const sortedComments = comments.sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();

        if (sortOrder === 'asc') {
          return dateA - dateB; // Oldest first
        } else {
          return dateB - dateA; // Newest first
        }
      });

      return {
        comments: sortedComments,
        lastEvaluatedKey: response.LastEvaluatedKey?.CommentPartitionKey,
      };
    } catch (error) {
      console.error('DynamoDB Error getting comments by media:', error);
      throw error;
    }
  }

  async updateComment(params: UpdateCommentParams): Promise<CommentRecord> {
    const { memorialId, mediaId, commentId, content, userId } = params;
    const now = new Date().toISOString();

    try {
      // First, get the current comment to add to edit history
      const currentComment = await this.getComment(
        memorialId,
        mediaId,
        commentId
      );
      if (!currentComment) {
        throw new Error('Comment not found');
      }

      // Verify user ownership
      if (currentComment.userId !== userId) {
        throw new Error("Unauthorized: Cannot edit another user's comment");
      }

      const editHistoryEntry: EditHistoryEntry = {
        editedAt: now,
        previousContent: currentComment.content,
      };

      const editHistory = [
        ...(currentComment.editHistory || []),
        editHistoryEntry,
      ];

      const response = await this.client.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            CommentPartitionKey: `COMMENT#${memorialId}#${mediaId}`,
            CommentSortKey: `COMMENT#${commentId}`,
          },
          UpdateExpression:
            'SET content = :content, updatedAt = :updatedAt, editHistory = :editHistory',
          ExpressionAttributeValues: {
            ':content': content,
            ':updatedAt': now,
            ':editHistory': editHistory,
          },
          ReturnValues: 'ALL_NEW',
        })
      );

      return response.Attributes as CommentRecord;
    } catch (error) {
      console.error('DynamoDB Error updating comment:', error);
      throw error;
    }
  }

  async deleteComment(params: DeleteCommentParams): Promise<void> {
    const { memorialId, mediaId, commentId, userId } = params;
    const now = new Date().toISOString();

    try {
      // First verify the comment exists and user has permission
      const comment = await this.getComment(memorialId, mediaId, commentId);
      if (!comment) {
        throw new Error('Comment not found');
      }

      if (comment.userId !== userId) {
        throw new Error("Unauthorized: Cannot delete another user's comment");
      }

      // Soft delete: mark as deleted
      await this.client.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            CommentPartitionKey: `COMMENT#${memorialId}#${mediaId}`,
            CommentSortKey: `COMMENT#${commentId}`,
          },
          UpdateExpression:
            'SET #status = :status, deletedAt = :deletedAt, updatedAt = :updatedAt',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':status': 'deleted',
            ':deletedAt': now,
            ':updatedAt': now,
          },
        })
      );
    } catch (error) {
      console.error('DynamoDB Error deleting comment:', error);
      throw error;
    }
  }

  async getCommentsByUser(
    params: GetUserCommentsParams
  ): Promise<CommentRecord[]> {
    const { userId, limit = 50, lastEvaluatedKey } = params;

    try {
      const response = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'UserCommentsIndex',
          KeyConditionExpression:
            'UserPartitionKey = :pk AND begins_with(UserCommentSortKey, :sk)',
          FilterExpression: '#status = :activeStatus',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
            ':sk': 'COMMENT#',
            ':activeStatus': 'active',
          },
          Limit: limit,
          ExclusiveStartKey: lastEvaluatedKey
            ? { UserPartitionKey: lastEvaluatedKey }
            : undefined,
          ScanIndexForward: false, // Most recent first
        })
      );

      return (response.Items as CommentRecord[]) || [];
    } catch (error) {
      console.error('DynamoDB Error getting comments by user:', error);
      throw error;
    }
  }

  // Method to get a single comment by ID
  async getComment(
    memorialId: string,
    mediaId: string,
    commentId: string
  ): Promise<CommentRecord | null> {
    try {
      const response = await this.client.send(
        new GetCommand({
          TableName: this.tableName,
          Key: {
            CommentPartitionKey: `COMMENT#${memorialId}#${mediaId}`,
            CommentSortKey: `COMMENT#${commentId}`,
          },
        })
      );

      return (response.Item as CommentRecord) || null;
    } catch (error) {
      console.error('DynamoDB Error getting comment:', error);
      throw error;
    }
  }

  // Method to get comments count for a media item
  async getCommentsCount(memorialId: string, mediaId: string): Promise<number> {
    try {
      const response = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'CommentPartitionKey = :pk',
          FilterExpression: '#status = :activeStatus',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `COMMENT#${memorialId}#${mediaId}`,
            ':activeStatus': 'active',
          },
          Select: 'COUNT',
        })
      );

      return response.Count || 0;
    } catch (error) {
      console.error('DynamoDB Error getting comments count:', error);
      throw error;
    }
  }
}
