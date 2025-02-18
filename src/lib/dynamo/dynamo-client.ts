import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { MediaMetadataRecord } from './types/media-metadata.record';

export class DynamoMediaMetadata {
  private client: DynamoDBDocumentClient;
  private tableName: string;

  constructor() {
    const dbClient = new DynamoDBClient({
      region: process.env.AWS_REGION,
    });

    this.client = DynamoDBDocumentClient.from(dbClient);
    this.tableName = process.env.DYNAMO_TABLE_NAME || 'mb-media-metadata';
  }

  private createPK(memorialId: string): string {
    return `MEMORIAL#${memorialId}`;
  }

  private createSK(timestamp: number, filename: string): string {
    return `MEDIA#${timestamp}#${filename}`;
  }

  private createGSI1PK(userId: string): string {
    return `USER#${userId}`;
  }

  private createGSI1SK(timestamp: number): string {
    return `MEDIA#${timestamp}`;
  }

  async createMediaRecord(data: {
    memorialId: string;
    userId: string;
    filename: string;
    mediaType: string;
    contentType: string;
    fileSize: number;
    s3Key: string;
  }): Promise<MediaMetadataRecord> {
    const timestamp = Date.now();
    const record: MediaMetadataRecord = {
      PK: this.createPK(data.memorialId),
      SK: this.createSK(timestamp, data.filename),
      GSI1PK: this.createGSI1PK(data.userId),
      GSI1SK: this.createGSI1SK(timestamp),
      mediaType: data.mediaType,
      originalFilename: data.filename,
      contentType: data.contentType,
      fileSize: data.fileSize,
      uploadedAt: new Date(timestamp).toISOString(),
      uploadedBy: data.userId,
      s3Key: data.s3Key,
      processingStatus: 'pending',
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
      console.error('Record being inserted:', JSON.stringify(record, null, 2));
      throw error;
    }
  }

  async getMediaByMemorial(memorialId: string, limit = 20, lastKey?: any) {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: {
          ':pk': this.createPK(memorialId),
        },
        Limit: limit,
        ExclusiveStartKey: lastKey,
        ScanIndexForward: false, // newest first
      })
    );

    return {
      items: response.Items as MediaMetadataRecord[],
      lastKey: response.LastEvaluatedKey,
    };
  }

  async getMediaByUser(userId: string, limit = 20, lastKey?: any) {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        ExpressionAttributeValues: {
          ':pk': this.createGSI1PK(userId),
        },
        Limit: limit,
        ExclusiveStartKey: lastKey,
        ScanIndexForward: false,
      })
    );

    return {
      items: response.Items as MediaMetadataRecord[],
      lastKey: response.LastEvaluatedKey,
    };
  }

  async updateProcessingStatus(
    memorialId: string,
    sk: string,
    status: MediaMetadataRecord['processingStatus'],
    metadata?: {
      width?: number;
      height?: number;
      duration?: number;
      thumbnailKey?: string;
      processedKey?: string;
    }
  ) {
    const updateExpression = ['SET processingStatus = :status'];
    const expressionValues: Record<string, any> = {
      ':status': status,
    };

    if (metadata) {
      Object.entries(metadata).forEach(([key, value]) => {
        if (value !== undefined) {
          updateExpression.push(`#${key} = :${key}`);
          expressionValues[`:${key}`] = value;
        }
      });
    }

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          PK: this.createPK(memorialId),
          SK: sk,
        },
        UpdateExpression: updateExpression.join(', '),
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
}
