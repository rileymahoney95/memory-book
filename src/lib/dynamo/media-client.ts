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
    const uuid = crypto.randomUUID();
    const now = new Date().toISOString();

    const record: MediaRecord = {
      memorialId: data.memorialId,
      mediaId: uuid, // DynamoDB sort key
      uuid, // Application identifier (same value as mediaId)
      status: 'public',
      s3Key: data.s3Key,
      contentType: data.contentType,
      mediaType: data.mediaType,
      fileSize: data.fileSize,
      originalFileName: data.filename,
      processingStatus: 'pending',
      uploadedByUserId: data.userId,
      createdAt: now,
      updatedAt: now,
      version: 1,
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
        ScanIndexForward: false,
      })
    );

    return {
      items: response.Items as MediaRecord[],
      lastKey: response.LastEvaluatedKey,
    };
  }

  async updateProcessingStatus(
    memorialId: string,
    uuid: string,
    status: MediaRecord['processingStatus'],
    metadata?: {
      width?: number;
      height?: number;
      duration?: number;
      thumbnailKey?: string;
      processedKey?: string;
    }
  ) {
    const updateExpressions = ['SET processingStatus = :status', 'updatedAt = :updatedAt', '#version = #version + :incr'];
    const expressionValues: Record<string, any> = {
      ':status': status,
      ':updatedAt': new Date().toISOString(),
      ':incr': 1,
    };

    const expressionNames: Record<string, string> = {
      '#version': 'version'
    };

    if (metadata) {
      Object.entries(metadata).forEach(([key, value]) => {
        if (value !== undefined) {
          updateExpressions.push(`#${key} = :${key}`);
          expressionValues[`:${key}`] = value;
          expressionNames[`#${key}`] = key;
        }
      });
    }

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          memorialId,
          mediaId: uuid,
        },
        UpdateExpression: updateExpressions.join(', '),
        ExpressionAttributeValues: expressionValues,
        ExpressionAttributeNames: expressionNames,
      })
    );
  }

  async getMedia(
    memorialId: string,
    uuid: string
  ): Promise<MediaRecord | null> {
    const response = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
      })
    );

    return (response.Item as MediaRecord) || null;
  }

  async getMediaByUuid(memorialId: string, uuid: string): Promise<MediaRecord | null> {
    // Since uuid === mediaId in our schema, we can query directly
    return this.getMedia(memorialId, uuid);
  }

  async deleteMedia(memorialId: string, uuid: string): Promise<void> {
    await this.client.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
      })
    );
  }

  async updateMediaStatus(
    memorialId: string, 
    uuid: string, 
    status: MediaRecord['status']
  ): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
        UpdateExpression: 'SET #status = :status, updatedAt = :updatedAt, #version = #version + :incr',
        ExpressionAttributeNames: { 
          '#status': 'status',
          '#version': 'version'
        },
        ExpressionAttributeValues: { 
          ':status': status,
          ':updatedAt': new Date().toISOString(),
          ':incr': 1
        },
      })
    );
  }

  async markMediaAsDeleted(
    memorialId: string, 
    uuid: string
  ): Promise<void> {
    const deletedAt = new Date().toISOString();

    try {
      const updateCommand = new UpdateCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
        UpdateExpression: 'SET deletedAt = :deletedAt, #status = :status, updatedAt = :updatedAt, #version = #version + :incr',
        ExpressionAttributeNames: { 
          '#status': 'status',
          '#version': 'version'
        },
        ExpressionAttributeValues: { 
          ':deletedAt': deletedAt,
          ':status': 'deleted',
          ':updatedAt': deletedAt,
          ':incr': 1
        },
        ReturnValues: 'ALL_NEW'
      });

      await this.client.send(updateCommand);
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
