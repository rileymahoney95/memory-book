import {
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
  ScanCommand,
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

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    // Using scan operation - works without GSI but is less efficient
    // TODO: Create EmailIndex GSI for better performance
    const response = await this.client.send(
      new ScanCommand({
        TableName: this.tableName,
        FilterExpression: 'email = :email',
        ExpressionAttributeValues: {
          ':email': email,
        },
      })
    );

    if (response.Items && response.Items.length > 0) {
      return response.Items[0] as UserRecord;
    }

    return null;
  }

  async createOrGetUser(email: string, name: string): Promise<UserRecord> {
    // First try to get existing user by email
    const existingUser = await this.getUserByEmail(email);
    if (existingUser) {
      return existingUser;
    }

    // Create new user with UUID
    const userId = crypto.randomUUID();
    const newUser: Omit<UserRecord, 'createdAt'> = {
      userId,
      email,
      name,
      role: 'user',
    };

    return await this.createUser(newUser);
  }

  async updateUser(
    userId: string,
    updates: Partial<Omit<UserRecord, 'userId' | 'createdAt'>>
  ): Promise<void> {
    // Filter out undefined values
    const filteredUpdates = Object.fromEntries(
      Object.entries(updates).filter(([_, value]) => value !== undefined)
    );

    if (Object.keys(filteredUpdates).length === 0) {
      return;
    }

    const updateExpression =
      'SET ' +
      Object.keys(filteredUpdates)
        .map((key) => `#${key} = :${key}`)
        .join(', ');

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
        UpdateExpression: updateExpression,
        ExpressionAttributeNames: Object.keys(filteredUpdates).reduce(
          (acc, key) => ({ ...acc, [`#${key}`]: key }),
          {}
        ),
        ExpressionAttributeValues: Object.entries(filteredUpdates).reduce(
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
