import {
  PutCommand,
  GetCommand,
  QueryCommand,
  UpdateCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { BaseDynamoClient } from './dynamo-client';
import { MemorialRecord } from './types/memorial.record';

export class DynamoMemorialsClient extends BaseDynamoClient {
  private tableName: string;

  constructor() {
    super();
    this.tableName = process.env.DYNAMO_MEMORIALS_TABLE_NAME || 'Memorials';
  }

  async createMemorial(memorial: MemorialRecord): Promise<MemorialRecord> {
    const record: MemorialRecord = {
      ...memorial,
      createdAt: new Date().toISOString(),
    };

    await this.client.send(
      new PutCommand({
        TableName: this.tableName,
        Item: record,
      })
    );

    return record;
  }

  async getMemorial(memorialId: string): Promise<MemorialRecord | null> {
    const response = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { memorialId },
      })
    );

    return (response.Item as MemorialRecord) || null;
  }

  async getMemorialsByCustomer(customerSlug: string) {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'CustomerSlugIndex',
        KeyConditionExpression: 'customerSlug = :customerSlug',
        ExpressionAttributeValues: {
          ':customerSlug': customerSlug,
        },
      })
    );

    return response.Items as MemorialRecord[];
  }

  async updateMemorial(
    memorialId: string,
    updates: Partial<Omit<MemorialRecord, 'memorialId' | 'createdAt' | 'type'>>
  ): Promise<void> {
    console.log('Updating memorial with ID:', memorialId);
    console.log('Update payload:', JSON.stringify(updates, null, 2));

    // Filter out undefined values to avoid DynamoDB errors
    const filteredUpdates = Object.fromEntries(
      Object.entries(updates).filter(([_, value]) => value !== undefined)
    );

    if (Object.keys(filteredUpdates).length === 0) {
      console.warn('No valid updates to apply');
      return;
    }

    const updateExpression =
      'SET ' +
      Object.keys(filteredUpdates)
        .map((key) => `#${key} = :${key}`)
        .join(', ');

    const params = {
      TableName: this.tableName,
      Key: { memorialId },
      UpdateExpression: updateExpression,
      ExpressionAttributeNames: Object.keys(filteredUpdates).reduce(
        (acc, key) => ({ ...acc, [`#${key}`]: key }),
        {}
      ),
      ExpressionAttributeValues: Object.entries(filteredUpdates).reduce(
        (acc, [key, value]) => ({ ...acc, [`:${key}`]: value }),
        {}
      ),
    };

    console.log('DynamoDB update params:', JSON.stringify(params, null, 2));

    try {
      await this.client.send(new UpdateCommand(params));
      console.log('Memorial update successful');
    } catch (error) {
      console.error('DynamoDB update error:', error);
      throw error;
    }
  }

  async deleteMemorial(memorialId: string): Promise<void> {
    await this.client.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: { memorialId },
      })
    );
  }
}
