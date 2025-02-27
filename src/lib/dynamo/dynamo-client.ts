import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export class BaseDynamoClient {
  protected client: DynamoDBDocumentClient;

  constructor() {
    const dbClient = new DynamoDBClient({
      region: process.env.AWS_REGION,
    });
    this.client = DynamoDBDocumentClient.from(dbClient);
  }
}
