import {
  QueryCommand,
  GetCommand,
  DeleteCommand,
  PutCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { BaseDynamoClient } from './dynamo-client';
import { MediaRecord } from './types/media.record';

export class DynamoMediaClient extends BaseDynamoClient {
  private tableName: string;

  constructor() {
    super();
    this.tableName = process.env.DYNAMO_MEDIA_TABLE_NAME || 'Media';
  }

  async createMediaRecord(data: {
    memorialId: string;
    userId: string;
    filename: string;
    mediaType: string;
    contentType: string;
    fileSize: number;
    s3Key: string;
    caption?: string;
    contributorFirstName?: string;
    contributorLastName?: string;
  }): Promise<MediaRecord> {
    const timestamp = Date.now();
    const mediaId = `MEDIA#${timestamp}#${data.filename}`;

    const record: MediaRecord = {
      memorialId: data.memorialId,
      mediaId,
      status: 'public',
      s3Key: data.s3Key,
      contentType: data.contentType,
      mediaType: data.mediaType,
      fileSize: data.fileSize,
      originalFileName: data.filename,
      processingStatus: 'pending',
      uploadedByUserId: data.userId,
      uploadedAt: new Date(timestamp).toISOString(),
      ...(data.caption && { caption: data.caption }),
      ...(data.contributorFirstName && {
        contributorFirstName: data.contributorFirstName,
      }),
      ...(data.contributorLastName && {
        contributorLastName: data.contributorLastName,
      }),
    };

    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tableName,
          Item: record,
        })
      );
      return record;
    } catch (error) {
      console.error('DynamoDB Error:', error);
      throw error;
    }
  }

  async getMediaByMemorial(
    memorialId: string,
    limit = 20,
    lastEvaluatedKey?: any
  ) {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'memorialId = :memorialId',
        // Filter out both deletedAt field AND status='deleted' for comprehensive coverage
        FilterExpression: 'attribute_not_exists(deletedAt) AND #status <> :deletedStatus',
        ExpressionAttributeNames: {
          '#status': 'status'
        },
        ExpressionAttributeValues: {
          ':memorialId': memorialId,
          ':deletedStatus': 'deleted'
        },
        Limit: limit,
        ExclusiveStartKey: lastEvaluatedKey,
        ScanIndexForward: false, // newest first
      })
    );

    return {
      items: response.Items as MediaRecord[],
      lastKey: response.LastEvaluatedKey,
    };
  }

  async updateProcessingStatus(
    memorialId: string,
    mediaId: string,
    status: MediaRecord['processingStatus'],
    metadata?: {
      width?: number;
      height?: number;
      duration?: number;
      thumbnailKey?: string;
      processedKey?: string;
    }
  ) {
    const updateExpressions = ['SET processingStatus = :status'];
    const expressionValues: Record<string, any> = {
      ':status': status,
    };

    if (metadata) {
      Object.entries(metadata).forEach(([key, value]) => {
        if (value !== undefined) {
          updateExpressions.push(`#${key} = :${key}`);
          expressionValues[`:${key}`] = value;
        }
      });
    }

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          memorialId,
          mediaId,
        },
        UpdateExpression: updateExpressions.join(', '),
        ExpressionAttributeValues: expressionValues,
        ExpressionAttributeNames: metadata
          ? Object.keys(metadata).reduce(
              (acc, key) => ({ ...acc, [`#${key}`]: key }),
              {}
            )
          : undefined,
      })
    );
  }

  async getMedia(
    memorialId: string,
    mediaId: string
  ): Promise<MediaRecord | null> {
    const response = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId },
      })
    );

    return (response.Item as MediaRecord) || null;
  }

  async deleteMedia(memorialId: string, mediaId: string): Promise<void> {
    await this.client.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId },
      })
    );
  }

  async updateMediaStatus(
    memorialId: string, 
    mediaId: string, 
    status: MediaRecord['status']
  ): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId },
        UpdateExpression: 'SET #status = :status',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':status': status },
      })
    );
  }

  async markMediaAsDeleted(
    memorialId: string, 
    mediaId: string
  ): Promise<void> {
    const deletedAt = new Date().toISOString();

    try {
      // First try the new deletedAt approach
      try {
        const updateCommand = new UpdateCommand({
          TableName: this.tableName,
          Key: { memorialId, mediaId },
          UpdateExpression: 'SET deletedAt = :deletedAt',
          ExpressionAttributeValues: { ':deletedAt': deletedAt },
          ReturnValues: 'ALL_NEW'
        });

        const result = await this.client.send(updateCommand);
        
        // Verify the update actually worked
        if (!result.Attributes?.deletedAt) {
          throw new Error('DynamoDB update succeeded but deletedAt field was not set');
        }

        return; // Success with deletedAt approach

      } catch (deletedAtError) {
        // Fallback to status approach (which we know works)
        const fallbackCommand = new UpdateCommand({
          TableName: this.tableName,
          Key: { memorialId, mediaId },
          UpdateExpression: 'SET #status = :status, deletedAt = :deletedAt',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { 
            ':status': 'deleted', 
            ':deletedAt': deletedAt 
          },
          ReturnValues: 'ALL_NEW'
        });

        await this.client.send(fallbackCommand);
      }

    } catch (error) {
      console.error('Error marking media as deleted:', error);
      throw error;
    }
  }

  async getMediaByUploader(uploadedByUserId: string) {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'UploaderIndex',
        KeyConditionExpression: 'uploadedByUserId = :uploadedByUserId',
        ExpressionAttributeValues: {
          ':uploadedByUserId': uploadedByUserId,
        },
      })
    );

    return response.Items as MediaRecord[];
  }
}
