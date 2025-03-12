import {
  PutCommand,
  GetCommand,
  QueryCommand,
  UpdateCommand,
  DeleteCommand,
  ScanCommand,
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

  async searchMemorials(
    firstName: string,
    lastName: string
  ): Promise<MemorialRecord[]> {
    // Create a filter expression for the scan operation
    const nameExpressions: string[] = [];
    const expressionAttributeValues: Record<string, any> = {};
    const expressionAttributeNames: Record<string, string> = {
      '#visibility': 'visibility',
    };

    // We need to split the search into first and last name parts
    if (firstName) {
      nameExpressions.push('contains(#firstName, :firstName)');
      expressionAttributeValues[':firstName'] = firstName;
      expressionAttributeNames['#firstName'] = 'firstName';
    }

    if (lastName) {
      nameExpressions.push('contains(#lastName, :lastName)');
      expressionAttributeValues[':lastName'] = lastName;
      expressionAttributeNames['#lastName'] = 'lastName';
    }

    // Always include visibility filter to return public memorials
    expressionAttributeValues[':public'] = 'public';

    // Construct a filter expression that handles all cases properly
    let filterExpression: string;

    if (nameExpressions.length > 0) {
      // If we have name search criteria, combine them with OR and include visibility
      filterExpression = `(${nameExpressions.join(
        ' OR '
      )}) AND #visibility = :public`;
    } else {
      // If we only have visibility criteria
      filterExpression = '#visibility = :public';
    }

    // Create the scan command
    const command = new ScanCommand({
      TableName: this.tableName,
      FilterExpression: filterExpression,
      ExpressionAttributeNames: expressionAttributeNames,
      ExpressionAttributeValues: expressionAttributeValues,
    });

    // Execute the scan
    const response = await this.client.send(command);
    return response.Items as MemorialRecord[];
  }
}
