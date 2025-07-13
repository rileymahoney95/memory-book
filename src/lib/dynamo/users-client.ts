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
      // Default values for new fields for backward compatibility
      emailVerified: user.emailVerified ?? (user.provider === 'google' ? true : false),
      provider: user.provider,
      providerId: user.providerId,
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

  async createOrGetUser(email: string, name: string, provider?: string, providerId?: string): Promise<UserRecord> {
    // First try to get existing user by email
    const existingUser = await this.getUserByEmail(email);
    if (existingUser) {
      // Migrate existing users to have emailVerified flag if missing
      if (existingUser.emailVerified === undefined) {
        await this.updateUser(existingUser.userId, {
          emailVerified: provider === 'google' ? true : false,
          provider: provider,
          providerId: providerId,
        });
        existingUser.emailVerified = provider === 'google' ? true : false;
        existingUser.provider = provider;
        existingUser.providerId = providerId;
      }
      return existingUser;
    }

    // Create new user with UUID
    const userId = crypto.randomUUID();
    const newUser: Omit<UserRecord, 'createdAt'> = {
      userId,
      email,
      name,
      role: 'user',
      provider,
      providerId,
      emailVerified: provider === 'google' ? true : false,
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

  // Email verification methods
  async updateUserVerification(userId: string, verified: boolean): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
        UpdateExpression: 'SET emailVerified = :verified, emailVerificationToken = :token, emailVerificationExpires = :expires',
        ExpressionAttributeValues: {
          ':verified': verified,
          ':token': verified ? undefined : null, // Clear token when verified
          ':expires': verified ? undefined : null, // Clear expiration when verified
        },
      })
    );
  }

  async getUserByVerificationToken(token: string): Promise<UserRecord | null> {
    const response = await this.client.send(
      new ScanCommand({
        TableName: this.tableName,
        FilterExpression: 'emailVerificationToken = :token AND emailVerificationExpires > :now',
        ExpressionAttributeValues: {
          ':token': token,
          ':now': new Date().toISOString(),
        },
      })
    );

    if (response.Items && response.Items.length > 0) {
      return response.Items[0] as UserRecord;
    }

    return null;
  }

  async incrementLoginAttempts(userId: string): Promise<void> {
    const now = new Date().toISOString();
    const lockoutDuration = 15 * 60 * 1000; // 15 minutes
    const lockoutUntil = new Date(Date.now() + lockoutDuration).toISOString();

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
        UpdateExpression: 'ADD loginAttempts :inc SET lockoutUntil = if_not_exists(lockoutUntil, :lockout)',
        ExpressionAttributeValues: {
          ':inc': 1,
          ':lockout': lockoutUntil,
        },
      })
    );
  }

  async clearLoginAttempts(userId: string): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
        UpdateExpression: 'REMOVE loginAttempts, lockoutUntil',
      })
    );
  }

  async setEmailVerificationToken(userId: string, token: string, expiresAt: string): Promise<void> {
    const now = new Date().toISOString();
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
        UpdateExpression: 'SET emailVerificationToken = :token, emailVerificationExpires = :expires, emailVerificationSentAt = :sentAt',
        ExpressionAttributeValues: {
          ':token': token,
          ':expires': expiresAt,
          ':sentAt': now,
        },
      })
    );
  }

  async setPasswordHash(userId: string, passwordHash: string): Promise<void> {
    const now = new Date().toISOString();
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
        UpdateExpression: 'SET passwordHash = :hash, lastPasswordChange = :changed',
        ExpressionAttributeValues: {
          ':hash': passwordHash,
          ':changed': now,
        },
      })
    );
  }

  async checkAccountLockout(userId: string): Promise<boolean> {
    const user = await this.getUser(userId);
    if (!user || !user.lockoutUntil) {
      return false;
    }

    const lockoutTime = new Date(user.lockoutUntil);
    const now = new Date();
    
    if (now < lockoutTime) {
      return true; // Account is locked
    }

    // Lockout expired, clear it
    await this.clearLoginAttempts(userId);
    return false;
  }
}
