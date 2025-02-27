import {
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { BaseDynamoClient } from './dynamo-client';
import { UserRecord } from './types/user.record';

export class DynamoUsersClient extends BaseDynamoClient {
  private tableName: string;

  constructor() {
    super();
    this.tableName = process.env.DYNAMO_USERS_TABLE_NAME || 'Users';
  }

  async createUser(user: Omit<UserRecord, 'createdAt'>): Promise<UserRecord> {
    const record: UserRecord = {
      ...user,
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

  async getUser(userId: string): Promise<UserRecord | null> {
    const response = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { userId },
      })
    );

    return (response.Item as UserRecord) || null;
  }

  async updateUser(
    userId: string,
    updates: Partial<Omit<UserRecord, 'userId' | 'createdAt'>>
  ): Promise<void> {
    const updateExpression =
      'SET ' +
      Object.keys(updates)
        .map((key) => `#${key} = :${key}`)
        .join(', ');

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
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

  async deleteUser(userId: string): Promise<void> {
    await this.client.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: { userId },
      })
    );
  }
}
