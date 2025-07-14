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
import { dbLogger } from '@/lib/logger';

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

    dbLogger.info(
      {
        action: 'create_memorial',
        memorialId: record.memorialId,
        ownerUserId: record.ownerUserId,
        tableName: this.tableName,
      },
      'Creating memorial in DynamoDB'
    );

    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tableName,
          Item: record,
        })
      );

      dbLogger.info(
        {
          action: 'create_memorial_success',
          memorialId: record.memorialId,
          ownerUserId: record.ownerUserId,
        },
        'Memorial created successfully'
      );

      return record;
    } catch (error) {
      dbLogger.error(
        {
          action: 'create_memorial_failed',
          memorialId: record.memorialId,
          ownerUserId: record.ownerUserId,
          err: error,
        },
        'Failed to create memorial in DynamoDB'
      );
      throw error;
    }
  }

  async getMemorial(memorialId: string): Promise<MemorialRecord | null> {
    dbLogger.debug(
      {
        action: 'get_memorial',
        memorialId,
        tableName: this.tableName,
      },
      'Retrieving memorial from DynamoDB'
    );

    try {
      const response = await this.client.send(
        new GetCommand({
          TableName: this.tableName,
          Key: { memorialId },
        })
      );

      const memorial = (response.Item as MemorialRecord) || null;

      dbLogger.debug(
        {
          action: 'get_memorial_result',
          memorialId,
          found: !!memorial,
        },
        memorial ? 'Memorial found' : 'Memorial not found'
      );

      return memorial;
    } catch (error) {
      dbLogger.error(
        {
          action: 'get_memorial_failed',
          memorialId,
          err: error,
        },
        'Failed to retrieve memorial from DynamoDB'
      );
      throw error;
    }
  }

  async getMemorialsByCustomer(customerSlug: string) {
    dbLogger.debug(
      {
        action: 'get_memorials_by_customer',
        customerSlug,
        tableName: this.tableName,
      },
      'Querying memorials by customer slug'
    );

    try {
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

      const memorials = response.Items as MemorialRecord[];

      dbLogger.info(
        {
          action: 'get_memorials_by_customer_success',
          customerSlug,
          count: memorials.length,
        },
        `Found ${memorials.length} memorials for customer`
      );

      return memorials;
    } catch (error) {
      dbLogger.error(
        {
          action: 'get_memorials_by_customer_failed',
          customerSlug,
          err: error,
        },
        'Failed to query memorials by customer'
      );
      throw error;
    }
  }

  async updateMemorial(
    memorialId: string,
    updates: Partial<Omit<MemorialRecord, 'memorialId' | 'createdAt' | 'type'>>
  ): Promise<void> {
    dbLogger.info(
      {
        action: 'update_memorial',
        memorialId,
        updateFields: Object.keys(updates),
        tableName: this.tableName,
      },
      'Updating memorial in DynamoDB'
    );

    // Filter out undefined values to avoid DynamoDB errors
    const filteredUpdates = Object.fromEntries(
      Object.entries(updates).filter(([, value]) => value !== undefined)
    );

    if (Object.keys(filteredUpdates).length === 0) {
      dbLogger.warn(
        {
          action: 'update_memorial_no_changes',
          memorialId,
        },
        'No valid updates to apply'
      );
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

    dbLogger.debug(
      {
        action: 'update_memorial_params',
        memorialId,
        updateExpression,
        fieldsCount: Object.keys(filteredUpdates).length,
      },
      'Executing DynamoDB update'
    );

    try {
      await this.client.send(new UpdateCommand(params));

      dbLogger.info(
        {
          action: 'update_memorial_success',
          memorialId,
          updatedFields: Object.keys(filteredUpdates),
        },
        'Memorial updated successfully'
      );
    } catch (error) {
      dbLogger.error(
        {
          action: 'update_memorial_failed',
          memorialId,
          updateFields: Object.keys(filteredUpdates),
          err: error,
        },
        'DynamoDB update failed'
      );
      throw error;
    }
  }

  async deleteMemorial(memorialId: string): Promise<void> {
    dbLogger.warn(
      {
        action: 'delete_memorial',
        memorialId,
        tableName: this.tableName,
      },
      'Deleting memorial from DynamoDB'
    );

    try {
      await this.client.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: { memorialId },
        })
      );

      dbLogger.warn(
        {
          action: 'delete_memorial_success',
          memorialId,
        },
        'Memorial deleted successfully'
      );
    } catch (error) {
      dbLogger.error(
        {
          action: 'delete_memorial_failed',
          memorialId,
          err: error,
        },
        'Failed to delete memorial from DynamoDB'
      );
      throw error;
    }
  }

  async searchMemorials(
    firstName: string,
    lastName: string
  ): Promise<MemorialRecord[]> {
    dbLogger.info(
      {
        action: 'search_memorials',
        hasFirstName: !!firstName,
        hasLastName: !!lastName,
        tableName: this.tableName,
      },
      'Searching memorials with scan operation'
    );

    // Create a filter expression for the scan operation
    const nameExpressions: string[] = [];
    const expressionAttributeValues: Record<string, unknown> = {};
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

    try {
      // Execute the scan
      const response = await this.client.send(command);
      const memorials = response.Items as MemorialRecord[];

      dbLogger.info(
        {
          action: 'search_memorials_success',
          resultCount: memorials.length,
          scannedCount: response.ScannedCount,
          hasFirstName: !!firstName,
          hasLastName: !!lastName,
        },
        `Memorial search completed: ${memorials.length} results`
      );

      return memorials;
    } catch (error) {
      dbLogger.error(
        {
          action: 'search_memorials_failed',
          hasFirstName: !!firstName,
          hasLastName: !!lastName,
          err: error,
        },
        'Memorial search failed'
      );
      throw error;
    }
  }
}
