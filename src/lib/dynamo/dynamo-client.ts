import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export class BaseDynamoClient {
  protected client: DynamoDBDocumentClient;

  constructor() {
    // Add better error handling for missing credentials
    if (!process.env.AWS_REGION) {
      console.warn('AWS_REGION is not defined, using default region us-east-1');
    }

    const dbClient = new DynamoDBClient({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
      // Add local endpoint for development if using DynamoDB local
      ...(process.env.DYNAMODB_LOCAL_ENDPOINT && {
        endpoint: process.env.DYNAMODB_LOCAL_ENDPOINT,
      }),
    });

    this.client = DynamoDBDocumentClient.from(dbClient, {
      marshallOptions: {
        removeUndefinedValues: true, // Remove undefined values to avoid DynamoDB errors
      },
      unmarshallOptions: {
        wrapNumbers: false, // Convert DynamoDB numbers to JavaScript numbers
      },
    });
  }
}
