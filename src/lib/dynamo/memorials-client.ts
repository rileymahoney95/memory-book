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

  async createMemorial(
    memorial: Omit<MemorialRecord, 'createdAt'>
  ): Promise<MemorialRecord> {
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
    updates: Partial<Omit<MemorialRecord, 'id' | 'createdAt'>>
  ): Promise<void> {
    const updateExpression =
      'SET ' +
      Object.keys(updates)
        .map((key) => `#${key} = :${key}`)
        .join(', ');

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { memorialId },
        UpdateExpression: updateExpression,
        ExpressionAttributeNames: Object.keys(updates).reduce(
          (acc, key) => ({ ...acc, [`#${key}`]: key }),
          {}
        ),
        ExpressionAttributeValues: Object.entries(updates).reduce(
          (acc, [key, value]) => ({ ...acc, [`:${key}`]: value }),
          {}
        ),
      })
    );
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
