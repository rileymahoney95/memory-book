# AWS CDK Implementation Plan: MemoryBook Infrastructure

## Executive Summary

MemoryBook is a Next.js digital memorial platform hosted on Vercel with AWS backend services. This plan outlines the complete CDK implementation for deploying DynamoDB, S3, and CloudFront infrastructure across staging and production environments in a new AWS Organizational Unit.

## 1. Infrastructure Overview

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Vercel Frontend                          │
│              Next.js 15 + TypeScript                       │
│              NextAuth.js (Google OAuth)                    │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│                  AWS Backend Services                       │
├─────────────────────┬───────────────────────────────────────┤
│   DynamoDB Tables   │   S3 + CloudFront    │   IAM Roles    │
│   - Users           │   - Media Storage     │   - Vercel     │
│   - Memorials       │   - Presigned URLs    │   - Lambda     │
│   - Media           │   - CDN Distribution  │   - S3 Access  │
└─────────────────────────────────────────────────────────────┘
```

### Environment Comparison

| Resource        | Staging                   | Production                   | Notes                            |
| --------------- | ------------------------- | ---------------------------- | -------------------------------- |
| DynamoDB Tables | On-Demand                 | Provisioned + Auto-scaling   | Cost optimization                |
| S3 Bucket       | Single bucket with prefix | Single bucket with prefix    | Environment isolation via naming |
| CloudFront      | Standard distribution     | Premium with WAF             | Enhanced security for prod       |
| Backup          | Basic                     | Cross-region + PITR          | Enhanced disaster recovery       |
| Monitoring      | Basic CloudWatch          | Enhanced monitoring + alerts | Production observability         |

## 2. Database Analysis & Design

### DynamoDB Table Structure

#### Users Table

```typescript
TableName: `${environment}-memorybook-users`
PartitionKey: userId (String)
// No Sort Key - uses simple key structure

GlobalSecondaryIndexes:
  - UserEmailIndex:
      PartitionKey: email (String)
      ProjectionType: ALL
```

#### Memorials Table

```typescript
TableName: `${environment}-memorybook-memorials`
PartitionKey: memorialId (String)
// No Sort Key - uses simple key structure

GlobalSecondaryIndexes:
  - OwnerIndex:
      PartitionKey: ownerUserId (String)
      ProjectionType: ALL
  - VisibilityIndex:
      PartitionKey: visibility (String)
      SortKey: createdAt (String)
      ProjectionType: ALL // For public memorial search
  - SearchIndex:
      PartitionKey: searchableText (String)
      ProjectionType: ALL // For memorial search functionality
```

#### Media Table

```typescript
TableName: `${environment}-memorybook-media`
PartitionKey: memorialId (String)
SortKey: mediaId (String) // UUID

GlobalSecondaryIndexes:
  - UploaderIndex:
      PartitionKey: uploadedByUserId (String)
      SortKey: createdAt (String)
      ProjectionType: ALL
  - MediaTypeIndex:
      PartitionKey: mediaType (String)
      SortKey: createdAt (String)
      ProjectionType: ALL // For filtering by media type
```

### Access Patterns

- **User Management**: 
  - Primary: Create/read by userId (PK: userId)
  - Secondary: Lookup by email via UserEmailIndex (PK: email)
- **Memorial Operations**: 
  - Primary: CRUD by memorialId (PK: memorialId)
  - Secondary: List by owner via OwnerIndex (PK: ownerUserId)
  - Secondary: Search public memorials via VisibilityIndex (PK: visibility, SK: createdAt)
  - Secondary: Text search via SearchIndex (PK: searchableText) - requires preprocessing memorial text
- **Media Management**: 
  - Primary: List/manage by memorial (PK: memorialId, SK: mediaId)
  - Secondary: Track contributor uploads via UploaderIndex (PK: uploadedByUserId, SK: createdAt)
  - Secondary: Filter by media type via MediaTypeIndex (PK: mediaType, SK: createdAt)
- **Contributors**: Track who uploaded what with name attribution (contributorFirstName, contributorLastName fields)

## 3. S3 & CloudFront Configuration

### S3 Bucket Design

```typescript
BucketName: `${environment}-memorybook-media-${region}`

ObjectStructure:
  memorials/{memorialId}/
    ├── profile/main-{timestamp}.{ext}      # Main memorial photo
    ├── covers/cover-{index}-{timestamp}.{ext} # Cover photos
    └── media/{uuid}-{filename}             # User uploads

CORS Configuration:
  - AllowedOrigins: [vercel-domains, localhost]
  - AllowedMethods: [GET, POST, PUT]
  - AllowedHeaders: [Content-Type, x-amz-*]
  - MaxAge: 3000
```

### CloudFront Distribution

```typescript
Origins:
  - S3Bucket: memorybook-media
  - CustomDomainName: cdn-{environment}.memorybook.com

Behaviors:
  - /memorials/*:
      CachePolicyId: Managed-CachingOptimized
      TTL: 86400 (24 hours)
  - *.jpg, *.png, *.mp4:
      CachePolicyId: Managed-CachingOptimizedForUncompressedObjects
      TTL: 31536000 (1 year)

Security:
  - ViewerProtocolPolicy: REDIRECT_TO_HTTPS
  - AllowedMethods: [GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE]
```

## 4. Optional Lambda Infrastructure

### Lambda Functions (If Needed)

Based on code analysis, the project references `lambda-layer/nodejs/node_modules`, suggesting potential Lambda usage. If Lambda functions are required for:

- **Image Processing**: Thumbnail generation, image optimization
- **Video Processing**: Video transcoding, thumbnail extraction  
- **Background Tasks**: Email notifications, cleanup tasks
- **Webhooks**: Stripe webhook handling, external integrations

Include this Lambda construct:

```typescript
// lib/constructs/lambda-construct.ts
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';

export class LambdaConstruct extends Construct {
  public readonly mediaProcessorFunction: lambda.Function;

  constructor(scope: Construct, id: string, props: LambdaConstructProps) {
    super(scope, id);

    // Media processing Lambda
    this.mediaProcessorFunction = new lambdaNodejs.NodejsFunction(this, 'MediaProcessor', {
      runtime: lambda.Runtime.NODEJS_18_X,
      entry: 'lambda/media-processor/index.ts',
      handler: 'handler',
      timeout: cdk.Duration.minutes(5),
      memorySize: 1024,
      environment: {
        S3_BUCKET: props.mediaBucket.bucketName,
        DYNAMO_MEDIA_TABLE: props.mediaTable.tableName,
      },
    });

    // Grant permissions
    props.mediaBucket.grantReadWrite(this.mediaProcessorFunction);
    props.mediaTable.grantReadWriteData(this.mediaProcessorFunction);
  }
}
```

> **Note**: Lambda infrastructure is optional. Remove this section if Lambda functions are not needed for your deployment.

## 5. CDK Stack Implementation

### Stack Organization

```
memory-book-infrastructure/
├── lib/
│   ├── memory-book-stack.ts           # Main stack
│   ├── constructs/
│   │   ├── dynamodb-construct.ts      # DynamoDB tables
│   │   ├── s3-construct.ts            # S3 + CloudFront
│   │   └── iam-construct.ts           # IAM roles
│   └── config/
│       ├── staging-config.ts          # Staging parameters
│       └── production-config.ts       # Production parameters
├── bin/
│   └── memory-book.ts                 # CDK app entry
├── cdk.json
└── package.json
```

### Main Stack Implementation

```typescript
// lib/memory-book-stack.ts
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export interface MemoryBookStackProps extends cdk.StackProps {
  environment: 'staging' | 'production';
  domainName?: string;
  enableBackup: boolean;
  enableMonitoring: boolean;
}

export class MemoryBookStack extends cdk.Stack {
  public readonly userTable: dynamodb.Table;
  public readonly memorialTable: dynamodb.Table;
  public readonly mediaTable: dynamodb.Table;
  public readonly mediaBucket: s3.Bucket;
  public readonly distribution: cloudfront.Distribution;
  public readonly vercelRole: iam.Role;

  constructor(scope: Construct, id: string, props: MemoryBookStackProps) {
    super(scope, id, props);

    // DynamoDB Tables
    this.createDynamoDBTables(props);

    // S3 and CloudFront
    this.createS3AndCloudFront(props);

    // IAM Roles
    this.createIAMRoles(props);

    // Outputs
    this.createOutputs();
  }

  private createDynamoDBTables(props: MemoryBookStackProps) {
    // Users Table
    this.userTable = new dynamodb.Table(this, 'UsersTable', {
      tableName: `${props.environment}-memorybook-users`,
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      // No sort key - simple table structure
      billingMode:
        props.environment === 'production'
          ? dynamodb.BillingMode.PROVISIONED
          : dynamodb.BillingMode.PAY_PER_REQUEST,
      ...(props.environment === 'production' && {
        readCapacity: 5,
        writeCapacity: 5,
      }),
      pointInTimeRecovery: props.enableBackup,
      removalPolicy:
        props.environment === 'production'
          ? cdk.RemovalPolicy.RETAIN
          : cdk.RemovalPolicy.DESTROY,
    });

    // Add GSI for email lookup
    this.userTable.addGlobalSecondaryIndex({
      indexName: 'UserEmailIndex',
      partitionKey: { name: 'email', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
      ...(props.environment === 'production' && {
        readCapacity: 2,
        writeCapacity: 2,
      }),
    });

    // Memorials Table
    this.memorialTable = new dynamodb.Table(this, 'MemorialsTable', {
      tableName: `${props.environment}-memorybook-memorials`,
      partitionKey: { name: 'memorialId', type: dynamodb.AttributeType.STRING },
      // No sort key - simple table structure
      billingMode:
        props.environment === 'production'
          ? dynamodb.BillingMode.PROVISIONED
          : dynamodb.BillingMode.PAY_PER_REQUEST,
      ...(props.environment === 'production' && {
        readCapacity: 10,
        writeCapacity: 5,
      }),
      pointInTimeRecovery: props.enableBackup,
      removalPolicy:
        props.environment === 'production'
          ? cdk.RemovalPolicy.RETAIN
          : cdk.RemovalPolicy.DESTROY,
    });

    // Add GSIs for memorials
    this.memorialTable.addGlobalSecondaryIndex({
      indexName: 'OwnerIndex',
      partitionKey: {
        name: 'ownerUserId',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
      ...(props.environment === 'production' && {
        readCapacity: 5,
        writeCapacity: 2,
      }),
    });

    this.memorialTable.addGlobalSecondaryIndex({
      indexName: 'VisibilityIndex',
      partitionKey: { name: 'visibility', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
      ...(props.environment === 'production' && {
        readCapacity: 5,
        writeCapacity: 2,
      }),
    });

    // Add search index for memorial search functionality
    this.memorialTable.addGlobalSecondaryIndex({
      indexName: 'SearchIndex',
      partitionKey: { name: 'searchableText', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
      ...(props.environment === 'production' && {
        readCapacity: 3,
        writeCapacity: 1,
      }),
    });

    // Media Table
    this.mediaTable = new dynamodb.Table(this, 'MediaTable', {
      tableName: `${props.environment}-memorybook-media`,
      partitionKey: { name: 'memorialId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'mediaId', type: dynamodb.AttributeType.STRING },
      billingMode:
        props.environment === 'production'
          ? dynamodb.BillingMode.PROVISIONED
          : dynamodb.BillingMode.PAY_PER_REQUEST,
      ...(props.environment === 'production' && {
        readCapacity: 15,
        writeCapacity: 10,
      }),
      pointInTimeRecovery: props.enableBackup,
      removalPolicy:
        props.environment === 'production'
          ? cdk.RemovalPolicy.RETAIN
          : cdk.RemovalPolicy.DESTROY,
    });

    // Add GSI for uploader lookup
    this.mediaTable.addGlobalSecondaryIndex({
      indexName: 'UploaderIndex',
      partitionKey: {
        name: 'uploadedByUserId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
      ...(props.environment === 'production' && {
        readCapacity: 3,
        writeCapacity: 2,
      }),
    });

    // Add GSI for media type filtering
    this.mediaTable.addGlobalSecondaryIndex({
      indexName: 'MediaTypeIndex',
      partitionKey: { name: 'mediaType', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
      ...(props.environment === 'production' && {
        readCapacity: 2,
        writeCapacity: 1,
      }),
    });
  }

  private createS3AndCloudFront(props: MemoryBookStackProps) {
    // S3 Bucket
    this.mediaBucket = new s3.Bucket(this, 'MediaBucket', {
      bucketName: `${props.environment}-memorybook-media-${this.region}`,
      cors: [
        {
          allowedOrigins: ['https://*.vercel.app', 'http://localhost:3000'],
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.POST,
            s3.HttpMethods.PUT,
          ],
          allowedHeaders: ['*'],
          maxAge: 3000,
        },
      ],
      versioned: props.environment === 'production',
      lifecycleRules:
        props.environment === 'production'
          ? [
              {
                id: 'archive-old-versions',
                noncurrentVersionExpiration: cdk.Duration.days(90),
              },
            ]
          : [],
      removalPolicy:
        props.environment === 'production'
          ? cdk.RemovalPolicy.RETAIN
          : cdk.RemovalPolicy.DESTROY,
    });

    // CloudFront Distribution
    this.distribution = new cloudfront.Distribution(this, 'MediaDistribution', {
      defaultBehavior: {
        origin: new cloudfront.S3Origin(this.mediaBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      additionalBehaviors: {
        '*.jpg': {
          origin: new cloudfront.S3Origin(this.mediaBucket),
          cachePolicy:
            cloudfront.CachePolicy.CACHING_OPTIMIZED_FOR_UNCOMPRESSED_OBJECTS,
        },
        '*.png': {
          origin: new cloudfront.S3Origin(this.mediaBucket),
          cachePolicy:
            cloudfront.CachePolicy.CACHING_OPTIMIZED_FOR_UNCOMPRESSED_OBJECTS,
        },
        '*.mp4': {
          origin: new cloudfront.S3Origin(this.mediaBucket),
          cachePolicy:
            cloudfront.CachePolicy.CACHING_OPTIMIZED_FOR_UNCOMPRESSED_OBJECTS,
        },
      },
      ...(props.domainName && {
        domainNames: [`cdn-${props.environment}.${props.domainName}`],
      }),
    });
  }

  private createIAMRoles(props: MemoryBookStackProps) {
    // Vercel Role for serverless functions
    this.vercelRole = new iam.Role(this, 'VercelRole', {
      roleName: `${props.environment}-memorybook-vercel-role`,
      assumedBy: new iam.WebIdentityPrincipal(
        'arn:aws:iam::vercel:oidc-provider'
      ),
      description:
        'Role for Vercel serverless functions to access AWS resources',
      maxSessionDuration: cdk.Duration.hours(12), // Extended for long-running operations
    });

    // DynamoDB permissions - full read/write access
    [this.userTable, this.memorialTable, this.mediaTable].forEach((table) => {
      table.grantReadWriteData(this.vercelRole);
      
      // Grant GSI access
      this.vercelRole.addToPolicy(
        new iam.PolicyStatement({
          effect: iam.Effect.ALLOW,
          actions: [
            'dynamodb:Query',
            'dynamodb:Scan',
          ],
          resources: [`${table.tableArn}/index/*`],
        })
      );
    });

    // S3 permissions - comprehensive access for media operations
    this.mediaBucket.grantReadWrite(this.vercelRole);
    
    // Additional S3 permissions for presigned URLs and metadata
    this.vercelRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          's3:PutObjectAcl',
          's3:GetObjectAcl',
          's3:PutObjectTagging',
          's3:GetObjectTagging',
          's3:GetObjectVersion',
          's3:ListBucketVersions',
        ],
        resources: [
          this.mediaBucket.bucketArn,
          `${this.mediaBucket.bucketArn}/*`,
        ],
      })
    );

    // CloudFront permissions - invalidation and distribution info
    this.vercelRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'cloudfront:CreateInvalidation',
          'cloudfront:GetInvalidation',
          'cloudfront:ListInvalidations',
          'cloudfront:GetDistribution',
        ],
        resources: [
          this.distribution.distributionArn,
          `${this.distribution.distributionArn}/*`,
        ],
      })
    );

    // CloudWatch Logs permissions for Pino logging
    this.vercelRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'logs:CreateLogGroup',
          'logs:CreateLogStream',
          'logs:PutLogEvents',
          'logs:DescribeLogStreams',
        ],
        resources: [
          `arn:aws:logs:${this.region}:${this.account}:log-group:/aws/lambda/*`,
          `arn:aws:logs:${this.region}:${this.account}:log-group:/vercel/*`,
        ],
      })
    );

    // Optional: Systems Manager Parameter Store access for configuration
    this.vercelRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'ssm:GetParameter',
          'ssm:GetParameters',
          'ssm:GetParametersByPath',
        ],
        resources: [
          `arn:aws:ssm:${this.region}:${this.account}:parameter/${props.environment}/memorybook/*`,
        ],
      })
    );
  }

  private createOutputs() {
    // DynamoDB Table Names
    new cdk.CfnOutput(this, 'UsersTableName', {
      value: this.userTable.tableName,
      exportName: `${this.stackName}-UsersTableName`,
    });

    new cdk.CfnOutput(this, 'MemorialsTableName', {
      value: this.memorialTable.tableName,
      exportName: `${this.stackName}-MemorialsTableName`,
    });

    new cdk.CfnOutput(this, 'MediaTableName', {
      value: this.mediaTable.tableName,
      exportName: `${this.stackName}-MediaTableName`,
    });

    // S3 Bucket
    new cdk.CfnOutput(this, 'MediaBucketName', {
      value: this.mediaBucket.bucketName,
      exportName: `${this.stackName}-MediaBucketName`,
    });

    // CloudFront Domain
    new cdk.CfnOutput(this, 'CloudFrontDomain', {
      value: this.distribution.distributionDomainName,
      exportName: `${this.stackName}-CloudFrontDomain`,
    });

    // IAM Role ARN
    new cdk.CfnOutput(this, 'VercelRoleArn', {
      value: this.vercelRole.roleArn,
      exportName: `${this.stackName}-VercelRoleArn`,
    });
  }
}
```

## 5. Environment Configuration

### Staging Configuration

```typescript
// lib/config/staging-config.ts
export const stagingConfig = {
  environment: 'staging' as const,
  enableBackup: false,
  enableMonitoring: false,
  domainName: undefined, // Use CloudFront default domain

  // Capacity settings
  dynamodb: {
    billingMode: 'PAY_PER_REQUEST',
  },

  // Cost optimization
  s3: {
    versioning: false,
    lifecycleRules: [],
  },
};
```

### Production Configuration

```typescript
// lib/config/production-config.ts
export const productionConfig = {
  environment: 'production' as const,
  enableBackup: true,
  enableMonitoring: true,
  domainName: 'memorybook.com',

  // Capacity settings
  dynamodb: {
    billingMode: 'PROVISIONED',
    readCapacity: {
      users: 5,
      memorials: 10,
      media: 15,
    },
    writeCapacity: {
      users: 5,
      memorials: 5,
      media: 10,
    },
  },

  // Enhanced features
  s3: {
    versioning: true,
    lifecycleRules: true,
    crossRegionReplication: true,
  },
};
```

## 6. Deployment Implementation

### CDK App Entry Point

```typescript
// bin/memory-book.ts
#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { MemoryBookStack } from '../lib/memory-book-stack';
import { stagingConfig } from '../lib/config/staging-config';
import { productionConfig } from '../lib/config/production-config';

const app = new cdk.App();

// Staging Stack
new MemoryBookStack(app, 'MemoryBookStaging', {
  ...stagingConfig,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
  },
  tags: {
    Environment: 'staging',
    Project: 'memory-book',
    Owner: 'engineering',
  },
});

// Production Stack
new MemoryBookStack(app, 'MemoryBookProduction', {
  ...productionConfig,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
  },
  tags: {
    Environment: 'production',
    Project: 'memory-book',
    Owner: 'engineering',
  },
});
```

### Package Configuration

```json
// package.json
{
  "name": "memory-book-infrastructure",
  "version": "1.0.0",
  "scripts": {
    "build": "tsc",
    "watch": "tsc -w",
    "test": "jest",
    "deploy:staging": "cdk deploy MemoryBookStaging --require-approval never",
    "deploy:production": "cdk deploy MemoryBookProduction --require-approval broadening",
    "diff:staging": "cdk diff MemoryBookStaging",
    "diff:production": "cdk diff MemoryBookProduction",
    "destroy:staging": "cdk destroy MemoryBookStaging",
    "synth": "cdk synth"
  },
  "dependencies": {
    "aws-cdk-lib": "^2.177.0",
    "constructs": "^10.4.2"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0",
    "jest": "^29.0.0",
    "@types/jest": "^29.0.0"
  }
}
```

## 7. Step-by-Step Deployment

### Prerequisites Setup

```bash
# 1. Install AWS CLI and CDK
npm install -g aws-cdk
aws configure

# 2. Bootstrap new AWS account for CDK
cdk bootstrap aws://ACCOUNT-NUMBER/us-east-1

# 3. Clone and setup infrastructure
git clone <infrastructure-repo>
cd memory-book-infrastructure
npm install
```

### Staging Deployment

```bash
# 1. Build and validate
npm run build
npm run test

# 2. Review changes
cdk diff MemoryBookStaging

# 3. Deploy staging
npm run deploy:staging

# 4. Verify deployment
aws dynamodb list-tables --query 'TableNames[?contains(@, `staging-memorybook`)]'
aws s3 ls | grep staging-memorybook
```

### Production Deployment

```bash
# 1. Review production changes
cdk diff MemoryBookProduction

# 2. Deploy with approval
npm run deploy:production

# 3. Verify deployment
aws dynamodb list-tables --query 'TableNames[?contains(@, `production-memorybook`)]'
aws s3 ls | grep production-memorybook
```

## 8. Vercel Environment Configuration

### Staging Environment Variables

```bash
# Vercel CLI setup for staging
# AWS Configuration
vercel env add AWS_REGION us-east-1 staging
vercel env add AWS_ACCESS_KEY_ID <staging-access-key> staging
vercel env add AWS_SECRET_ACCESS_KEY <staging-secret-key> staging
vercel env add S3_BUCKET_NAME staging-memorybook-media-us-east-1 staging
vercel env add CLOUDFRONT_DOMAIN <staging-cloudfront-domain> staging
vercel env add NEXT_PUBLIC_CLOUDFRONT_DOMAIN <staging-cloudfront-domain> staging

# DynamoDB Tables
vercel env add DYNAMO_USERS_TABLE_NAME staging-memorybook-users staging
vercel env add DYNAMO_MEMORIALS_TABLE_NAME staging-memorybook-memorials staging
vercel env add DYNAMO_MEDIA_TABLE_NAME staging-memorybook-media staging

# NextAuth Configuration
vercel env add NEXTAUTH_URL https://staging-memorybook.vercel.app staging
vercel env add NEXTAUTH_SECRET <32-character-random-string> staging
vercel env add GOOGLE_CLIENT_ID <staging-google-oauth-client-id> staging
vercel env add GOOGLE_CLIENT_SECRET <staging-google-oauth-client-secret> staging

# Stripe Configuration (Test Mode)
vercel env add STRIPE_SECRET_KEY <stripe-test-secret-key> staging
vercel env add STRIPE_WEBHOOK_SECRET <stripe-test-webhook-secret> staging
vercel env add NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY <stripe-test-publishable-key> staging

# Monitoring & Logging
vercel env add NODE_ENV staging staging
vercel env add LOG_LEVEL info staging
```

### Production Environment Variables

```bash
# Vercel CLI setup for production
# AWS Configuration
vercel env add AWS_REGION us-east-1 production
vercel env add AWS_ACCESS_KEY_ID <production-access-key> production
vercel env add AWS_SECRET_ACCESS_KEY <production-secret-key> production
vercel env add S3_BUCKET_NAME production-memorybook-media-us-east-1 production
vercel env add CLOUDFRONT_DOMAIN <production-cloudfront-domain> production
vercel env add NEXT_PUBLIC_CLOUDFRONT_DOMAIN <production-cloudfront-domain> production

# DynamoDB Tables
vercel env add DYNAMO_USERS_TABLE_NAME production-memorybook-users production
vercel env add DYNAMO_MEMORIALS_TABLE_NAME production-memorybook-memorials production
vercel env add DYNAMO_MEDIA_TABLE_NAME production-memorybook-media production

# NextAuth Configuration
vercel env add NEXTAUTH_URL https://memorybook.com production
vercel env add NEXTAUTH_SECRET <32-character-random-string> production
vercel env add GOOGLE_CLIENT_ID <production-google-oauth-client-id> production
vercel env add GOOGLE_CLIENT_SECRET <production-google-oauth-client-secret> production

# Stripe Configuration (Live Mode)
vercel env add STRIPE_SECRET_KEY <stripe-live-secret-key> production
vercel env add STRIPE_WEBHOOK_SECRET <stripe-live-webhook-secret> production
vercel env add NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY <stripe-live-publishable-key> production

# Monitoring & Logging
vercel env add NODE_ENV production production
vercel env add LOG_LEVEL warn production

# Optional: Enhanced monitoring
vercel env add SENTRY_DSN <sentry-dsn> production
vercel env add ANALYTICS_ID <analytics-tracking-id> production
```

## 9. Testing & Validation

### Infrastructure Testing

```typescript
// test/memory-book-stack.test.ts
import { Template, Match } from 'aws-cdk-lib/assertions';
import { MemoryBookStack } from '../lib/memory-book-stack';
import { App } from 'aws-cdk-lib';

test('DynamoDB Tables Created with Correct Schema', () => {
  const app = new App();
  const stack = new MemoryBookStack(app, 'TestStack', {
    environment: 'staging',
    enableBackup: false,
    enableMonitoring: false,
  });

  const template = Template.fromStack(stack);

  // Users Table - no sort key
  template.hasResourceProperties('AWS::DynamoDB::Table', {
    TableName: 'staging-memorybook-users',
    KeySchema: [
      {
        AttributeName: 'userId',
        KeyType: 'HASH',
      },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'UserEmailIndex',
        KeySchema: [
          {
            AttributeName: 'email',
            KeyType: 'HASH',
          },
        ],
      },
    ],
  });

  // Memorials Table - no sort key, with SearchIndex
  template.hasResourceProperties('AWS::DynamoDB::Table', {
    TableName: 'staging-memorybook-memorials',
    KeySchema: [
      {
        AttributeName: 'memorialId',
        KeyType: 'HASH',
      },
    ],
    GlobalSecondaryIndexes: Match.arrayWith([
      {
        IndexName: 'OwnerIndex',
        KeySchema: [
          {
            AttributeName: 'ownerUserId',
            KeyType: 'HASH',
          },
        ],
      },
      {
        IndexName: 'VisibilityIndex',
        KeySchema: [
          {
            AttributeName: 'visibility',
            KeyType: 'HASH',
          },
          {
            AttributeName: 'createdAt',
            KeyType: 'RANGE',
          },
        ],
      },
      {
        IndexName: 'SearchIndex',
        KeySchema: [
          {
            AttributeName: 'searchableText',
            KeyType: 'HASH',
          },
        ],
      },
    ]),
  });

  // Media Table - with sort key and MediaTypeIndex
  template.hasResourceProperties('AWS::DynamoDB::Table', {
    TableName: 'staging-memorybook-media',
    KeySchema: [
      {
        AttributeName: 'memorialId',
        KeyType: 'HASH',
      },
      {
        AttributeName: 'mediaId',
        KeyType: 'RANGE',
      },
    ],
    GlobalSecondaryIndexes: Match.arrayWith([
      {
        IndexName: 'UploaderIndex',
        KeySchema: [
          {
            AttributeName: 'uploadedByUserId',
            KeyType: 'HASH',
          },
          {
            AttributeName: 'createdAt',
            KeyType: 'RANGE',
          },
        ],
      },
      {
        IndexName: 'MediaTypeIndex',
        KeySchema: [
          {
            AttributeName: 'mediaType',
            KeyType: 'HASH',
          },
          {
            AttributeName: 'createdAt',
            KeyType: 'RANGE',
          },
        ],
      },
    ]),
  });
});

test('S3 Bucket and CloudFront Created with CORS', () => {
  const app = new App();
  const stack = new MemoryBookStack(app, 'TestStack', {
    environment: 'staging',
    enableBackup: false,
    enableMonitoring: false,
  });

  const template = Template.fromStack(stack);

  template.hasResourceProperties('AWS::S3::Bucket', {
    BucketName: 'staging-memorybook-media-us-east-1',
    CorsConfiguration: {
      CorsRules: [
        {
          AllowedOrigins: ['https://*.vercel.app', 'http://localhost:3000'],
          AllowedMethods: ['GET', 'POST', 'PUT'],
          AllowedHeaders: ['*'],
          MaxAge: 3000,
        },
      ],
    },
  });

  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: {
      DefaultCacheBehavior: {
        ViewerProtocolPolicy: 'redirect-to-https',
        AllowedMethods: Match.arrayWith(['GET', 'HEAD', 'OPTIONS', 'PUT', 'POST', 'PATCH', 'DELETE']),
      },
    },
  });
});

test('IAM Role with Enhanced Permissions', () => {
  const app = new App();
  const stack = new MemoryBookStack(app, 'TestStack', {
    environment: 'staging',
    enableBackup: false,
    enableMonitoring: false,
  });

  const template = Template.fromStack(stack);

  template.hasResourceProperties('AWS::IAM::Role', {
    RoleName: 'staging-memorybook-vercel-role',
    AssumeRolePolicyDocument: {
      Statement: [
        {
          Effect: 'Allow',
          Principal: {
            Federated: 'arn:aws:iam::vercel:oidc-provider',
          },
          Action: 'sts:AssumeRoleWithWebIdentity',
        },
      ],
    },
  });

  // Check for comprehensive IAM policies
  template.hasResourceProperties('AWS::IAM::Policy', {
    PolicyDocument: {
      Statement: Match.arrayWith([
        // DynamoDB GSI permissions
        {
          Effect: 'Allow',
          Action: ['dynamodb:Query', 'dynamodb:Scan'],
          Resource: Match.anyValue(),
        },
        // S3 extended permissions
        {
          Effect: 'Allow',
          Action: Match.arrayWith([
            's3:PutObjectAcl',
            's3:GetObjectAcl',
            's3:PutObjectTagging',
            's3:GetObjectTagging',
          ]),
          Resource: Match.anyValue(),
        },
        // CloudFront permissions
        {
          Effect: 'Allow',
          Action: Match.arrayWith([
            'cloudfront:CreateInvalidation',
            'cloudfront:GetInvalidation',
            'cloudfront:ListInvalidations',
          ]),
          Resource: Match.anyValue(),
        },
      ]),
    },
  });
});

test('Production Stack with Enhanced Features', () => {
  const app = new App();
  const stack = new MemoryBookStack(app, 'TestStack', {
    environment: 'production',
    enableBackup: true,
    enableMonitoring: true,
  });

  const template = Template.fromStack(stack);

  // Check for provisioned billing mode
  template.hasResourceProperties('AWS::DynamoDB::Table', {
    BillingMode: 'PROVISIONED',
    ProvisionedThroughput: {
      ReadCapacityUnits: Match.anyValue(),
      WriteCapacityUnits: Match.anyValue(),
    },
  });

  // Check for point-in-time recovery
  template.hasResourceProperties('AWS::DynamoDB::Table', {
    PointInTimeRecoverySpecification: {
      PointInTimeRecoveryEnabled: true,
    },
  });

  // Check for S3 versioning in production
  template.hasResourceProperties('AWS::S3::Bucket', {
    VersioningConfiguration: {
      Status: 'Enabled',
    },
  });
});
```

### Application Integration Testing

After CDK deployment, validate the infrastructure with comprehensive application testing:

```bash
# 1. DynamoDB Table Validation
echo "Testing DynamoDB tables..."
aws dynamodb describe-table --table-name staging-memorybook-users
aws dynamodb describe-table --table-name staging-memorybook-memorials  
aws dynamodb describe-table --table-name staging-memorybook-media

# Verify GSI creation
aws dynamodb describe-table --table-name staging-memorybook-memorials \
  --query 'Table.GlobalSecondaryIndexes[?IndexName==`SearchIndex`]'

# 2. S3 Bucket and CORS Validation
echo "Testing S3 bucket configuration..."
aws s3 ls s3://staging-memorybook-media-us-east-1/

# Test CORS configuration
aws s3api get-bucket-cors --bucket staging-memorybook-media-us-east-1

# Test presigned URL generation (requires running application)
curl -X POST http://localhost:3000/api/media/upload \
  -H "Content-Type: application/json" \
  -d '{"fileName": "test.jpg", "fileType": "image/jpeg", "memorialId": "test"}'

# 3. CloudFront Distribution Testing
echo "Testing CloudFront distribution..."
CLOUDFRONT_DOMAIN=$(aws cloudformation describe-stacks \
  --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDomain`].OutputValue' \
  --output text)

curl -I https://$CLOUDFRONT_DOMAIN/test/test-file.jpg

# 4. IAM Role Validation
echo "Testing IAM role permissions..."
aws iam get-role --role-name staging-memorybook-vercel-role
aws iam list-attached-role-policies --role-name staging-memorybook-vercel-role

# 5. Application Endpoints Testing
echo "Testing application integration..."

# Test NextAuth configuration
curl -I http://localhost:3000/api/auth/providers

# Test DynamoDB integration via API
curl -X GET http://localhost:3000/api/memorial/test-id \
  -H "Authorization: Bearer <test-token>"

# Test S3 upload flow
curl -X POST http://localhost:3000/api/media/upload \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <test-token>" \
  -d '{
    "fileName": "memorial-photo.jpg",
    "fileType": "image/jpeg", 
    "memorialId": "test-memorial-id",
    "contributorFirstName": "Test",
    "contributorLastName": "User"
  }'

# 6. Error Handling and Monitoring
echo "Testing error handling and monitoring..."

# Test invalid requests (should return proper error responses)
curl -X POST http://localhost:3000/api/memorial/create \
  -H "Content-Type: application/json" \
  -d '{"invalid": "data"}'

# Check CloudWatch logs for Pino structured logging
aws logs describe-log-groups --log-group-name-prefix "/vercel/staging-memorybook"

# 7. Environment Variables Validation
echo "Verifying environment variables are accessible..."

# Test via Vercel CLI (if deployed to Vercel)
vercel env ls staging

# Or test locally with environment file
node -e "
  console.log('AWS_REGION:', process.env.AWS_REGION);
  console.log('S3_BUCKET_NAME:', process.env.S3_BUCKET_NAME);
  console.log('DYNAMO_USERS_TABLE_NAME:', process.env.DYNAMO_USERS_TABLE_NAME);
  console.log('NEXTAUTH_SECRET:', process.env.NEXTAUTH_SECRET ? 'SET' : 'MISSING');
  console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? 'SET' : 'MISSING');
  console.log('STRIPE_SECRET_KEY:', process.env.STRIPE_SECRET_KEY ? 'SET' : 'MISSING');
"

# 8. Load Testing (Optional)
echo "Running basic load tests..."

# Test concurrent memorial creation
for i in {1..5}; do
  curl -X POST http://localhost:3000/api/memorial/create \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer <test-token>" \
    -d "{
      \"firstName\": \"Test$i\",
      \"lastName\": \"Memorial\", 
      \"dateOfBirth\": \"1990-01-01\",
      \"dateOfDeath\": \"2023-01-01\"
    }" &
done
wait

echo "Integration testing completed!"
```

### Automated Testing Script

Create a comprehensive test script to validate the entire deployment:

```bash
#!/bin/bash
# scripts/validate-deployment.sh

set -e

ENVIRONMENT=${1:-staging}
STACK_NAME="MemoryBook${ENVIRONMENT^}"

echo "🔍 Validating MemoryBook CDK deployment for $ENVIRONMENT environment..."

# Function to check if resource exists
check_resource() {
  local resource_type=$1
  local resource_name=$2
  echo "Checking $resource_type: $resource_name"
}

# 1. Validate CloudFormation Stack
echo "📋 Checking CloudFormation stack..."
aws cloudformation describe-stacks --stack-name $STACK_NAME > /dev/null
echo "✅ Stack exists and is in valid state"

# 2. Extract outputs
USERS_TABLE=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`UsersTableName`].OutputValue' --output text)
MEMORIALS_TABLE=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`MemorialsTableName`].OutputValue' --output text)
MEDIA_TABLE=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`MediaTableName`].OutputValue' --output text)
S3_BUCKET=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`MediaBucketName`].OutputValue' --output text)
CLOUDFRONT_DOMAIN=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDomain`].OutputValue' --output text)

# 3. Validate DynamoDB Tables
echo "🗄️  Validating DynamoDB tables..."
check_resource "DynamoDB Table" $USERS_TABLE
aws dynamodb describe-table --table-name $USERS_TABLE > /dev/null

check_resource "DynamoDB Table" $MEMORIALS_TABLE  
aws dynamodb describe-table --table-name $MEMORIALS_TABLE > /dev/null

check_resource "DynamoDB Table" $MEDIA_TABLE
aws dynamodb describe-table --table-name $MEDIA_TABLE > /dev/null

echo "✅ All DynamoDB tables are accessible"

# 4. Validate S3 Bucket
echo "🪣 Validating S3 bucket..."
check_resource "S3 Bucket" $S3_BUCKET
aws s3 ls s3://$S3_BUCKET/ > /dev/null
echo "✅ S3 bucket is accessible"

# 5. Validate CloudFront Distribution
echo "🌐 Validating CloudFront distribution..."
check_resource "CloudFront Distribution" $CLOUDFRONT_DOMAIN
curl -I https://$CLOUDFRONT_DOMAIN/ --max-time 10 || echo "⚠️  CloudFront may still be deploying"

# 6. Validate IAM Role
echo "🔐 Validating IAM role..."
IAM_ROLE="${ENVIRONMENT}-memorybook-vercel-role"
aws iam get-role --role-name $IAM_ROLE > /dev/null
echo "✅ IAM role exists and is accessible"

echo "🎉 Infrastructure validation completed successfully!"
echo ""
echo "📝 Next steps:"
echo "1. Update Vercel environment variables with these values:"
echo "   - DYNAMO_USERS_TABLE_NAME: $USERS_TABLE"
echo "   - DYNAMO_MEMORIALS_TABLE_NAME: $MEMORIALS_TABLE" 
echo "   - DYNAMO_MEDIA_TABLE_NAME: $MEDIA_TABLE"
echo "   - S3_BUCKET_NAME: $S3_BUCKET"
echo "   - CLOUDFRONT_DOMAIN: $CLOUDFRONT_DOMAIN"
echo "2. Deploy application to Vercel"
echo "3. Run application-level integration tests"
```

## 10. Cost Estimation

### Staging Environment (Monthly)

- **DynamoDB**: $5-15 (pay-per-request)
- **S3**: $5-20 (depending on storage)
- **CloudFront**: $1-10 (data transfer)
- **Total**: ~$15-50/month

### Production Environment (Monthly)

- **DynamoDB**: $50-200 (provisioned + auto-scaling)
- **S3**: $20-100 (storage + requests)
- **CloudFront**: $20-100 (data transfer + premium features)
- **Total**: ~$100-400/month

## 11. Monitoring & Alerts

### CloudWatch Integration with Pino Logging

The MemoryBook application uses Pino for structured logging. Enhanced monitoring should integrate with these patterns:

```typescript
// Add to production stack
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as logs from 'aws-cdk-lib/aws-logs';

private createMonitoring(props: MemoryBookStackProps) {
  if (!props.enableMonitoring) return;

  // Create SNS topic for alerts
  const alertsTopic = new sns.Topic(this, 'AlertsTopic', {
    displayName: `${props.environment}-memorybook-alerts`,
  });

  // Log Groups for structured Pino logs
  const apiLogGroup = new logs.LogGroup(this, 'ApiLogGroup', {
    logGroupName: `/vercel/${props.environment}-memorybook-api`,
    retention: props.environment === 'production' 
      ? logs.RetentionDays.ONE_MONTH 
      : logs.RetentionDays.ONE_WEEK,
  });

  const errorLogGroup = new logs.LogGroup(this, 'ErrorLogGroup', {
    logGroupName: `/vercel/${props.environment}-memorybook-errors`,
    retention: logs.RetentionDays.THREE_MONTHS,
  });

  // Metric Filters for Pino log levels
  const errorMetricFilter = new logs.MetricFilter(this, 'ErrorMetricFilter', {
    logGroup: apiLogGroup,
    metricNamespace: `MemoryBook/${props.environment}`,
    metricName: 'ErrorCount',
    filterPattern: logs.FilterPattern.stringValue('$.level', '>=', '50'), // Pino error level
    metricValue: '1',
  });

  const fatalMetricFilter = new logs.MetricFilter(this, 'FatalMetricFilter', {
    logGroup: apiLogGroup,
    metricNamespace: `MemoryBook/${props.environment}`,
    metricName: 'FatalCount',
    filterPattern: logs.FilterPattern.stringValue('$.level', '>=', '60'), // Pino fatal level
    metricValue: '1',
  });

  // DynamoDB alarms
  new cloudwatch.Alarm(this, 'HighDynamoDBErrors', {
    alarmName: `${props.environment}-memorybook-dynamodb-errors`,
    metric: this.userTable.metricThrottleEvents(),
    threshold: 5,
    evaluationPeriods: 2,
    treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
  }).addAlarmAction(new cloudwatchActions.SnsAction(alertsTopic));

  // S3 error alarms
  new cloudwatch.Alarm(this, 'HighS3Errors', {
    alarmName: `${props.environment}-memorybook-s3-errors`,
    metric: this.mediaBucket.metricBucketRequests(
      s3.BucketMetrics.ALL_REQUESTS,
      { statistic: 'Sum' }
    ),
    threshold: 1000,
    evaluationPeriods: 3,
    comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
  }).addAlarmAction(new cloudwatchActions.SnsAction(alertsTopic));

  // Application Error Rate Alarm (based on Pino error logs)
  new cloudwatch.Alarm(this, 'HighErrorRate', {
    alarmName: `${props.environment}-memorybook-error-rate`,
    metric: new cloudwatch.Metric({
      namespace: `MemoryBook/${props.environment}`,
      metricName: 'ErrorCount',
      statistic: 'Sum',
    }),
    threshold: 10,
    evaluationPeriods: 2,
    period: cdk.Duration.minutes(5),
  }).addAlarmAction(new cloudwatchActions.SnsAction(alertsTopic));

  // Fatal Error Alarm (immediate notification)
  new cloudwatch.Alarm(this, 'FatalErrors', {
    alarmName: `${props.environment}-memorybook-fatal-errors`,
    metric: new cloudwatch.Metric({
      namespace: `MemoryBook/${props.environment}`,
      metricName: 'FatalCount',
      statistic: 'Sum',
    }),
    threshold: 1,
    evaluationPeriods: 1,
    period: cdk.Duration.minutes(1),
  }).addAlarmAction(new cloudwatchActions.SnsAction(alertsTopic));

  // CloudFront error monitoring
  new cloudwatch.Alarm(this, 'CloudFrontErrorRate', {
    alarmName: `${props.environment}-memorybook-cloudfront-errors`,
    metric: this.distribution.metricErrorRate(),
    threshold: 5, // 5% error rate
    evaluationPeriods: 2,
    period: cdk.Duration.minutes(5),
  }).addAlarmAction(new cloudwatchActions.SnsAction(alertsTopic));

  // Dashboard for monitoring
  new cloudwatch.Dashboard(this, 'MonitoringDashboard', {
    dashboardName: `${props.environment}-memorybook-monitoring`,
    widgets: [
      [
        new cloudwatch.GraphWidget({
          title: 'DynamoDB Operations',
          left: [
            this.userTable.metricConsumedReadCapacityUnits(),
            this.memorialTable.metricConsumedReadCapacityUnits(),
            this.mediaTable.metricConsumedReadCapacityUnits(),
          ],
          right: [
            this.userTable.metricConsumedWriteCapacityUnits(),
            this.memorialTable.metricConsumedWriteCapacityUnits(),
            this.mediaTable.metricConsumedWriteCapacityUnits(),
          ],
        }),
      ],
      [
        new cloudwatch.GraphWidget({
          title: 'Application Errors (Pino Logs)',
          left: [
            new cloudwatch.Metric({
              namespace: `MemoryBook/${props.environment}`,
              metricName: 'ErrorCount',
              statistic: 'Sum',
            }),
            new cloudwatch.Metric({
              namespace: `MemoryBook/${props.environment}`,
              metricName: 'FatalCount',
              statistic: 'Sum',
            }),
          ],
        }),
      ],
      [
        new cloudwatch.GraphWidget({
          title: 'S3 and CloudFront Metrics',
          left: [this.mediaBucket.metricBucketRequests()],
          right: [this.distribution.metricRequests()],
        }),
      ],
    ],
  });
}
```

### Pino Log Structure Integration

Ensure your Pino logger configuration aligns with CloudWatch filtering:

```javascript
// Expected Pino log structure for monitoring
{
  "level": 50,           // 50=error, 60=fatal
  "time": 1640995200000,
  "msg": "Database connection failed",
  "userId": "user123",
  "memorialId": "memorial456",
  "operation": "CREATE_MEMORIAL",
  "error": {
    "type": "DatabaseError",
    "message": "Connection timeout"
  }
}
```

## 12. Security Considerations

### IAM Best Practices

- **Principle of Least Privilege**: Grant only necessary permissions
- **Resource-Level Permissions**: Scope permissions to specific resources
- **Role-Based Access**: Use IAM roles instead of user credentials
- **Regular Rotation**: Implement key rotation for production

### Data Protection

- **Encryption at Rest**: Enable for all DynamoDB tables and S3 buckets
- **Encryption in Transit**: Enforce HTTPS for all communications
- **Access Logging**: Enable CloudTrail and VPC Flow Logs
- **Backup Strategy**: Implement point-in-time recovery and cross-region backups

## 13. Disaster Recovery

### Backup Strategy

```typescript
// Production backup configuration
const backupPlan = new backup.BackupPlan(this, 'MemoryBookBackup', {
  backupPlanRules: [
    {
      ruleName: 'DailyBackups',
      targets: [
        backup.BackupResource.fromDynamoDbTable(this.userTable),
        backup.BackupResource.fromDynamoDbTable(this.memorialTable),
        backup.BackupResource.fromDynamoDbTable(this.mediaTable),
      ],
      scheduleExpression: events.Schedule.cron({ hour: '2', minute: '0' }),
      deleteAfter: cdk.Duration.days(30),
    },
  ],
});
```

### Cross-Region Strategy

- **S3 Cross-Region Replication**: Replicate critical media to us-west-2
- **DynamoDB Global Tables**: Enable for disaster recovery
- **CloudFront Global Distribution**: Automatic global edge caching

This comprehensive plan provides a production-ready CDK implementation for MemoryBook's AWS infrastructure, supporting both staging and production environments with proper security, monitoring, and disaster recovery capabilities.

---

# Implementation Execution Guide

## Overview: Phased Deployment Strategy

This implementation guide breaks down the CDK deployment into **6 phases over 12 days**, with **2 checkpoints per phase**. Each checkpoint is designed to be:
- **Achievable in 2-4 hours**
- **Independently testable**
- **Reversible if issues arise**
- **Building incrementally toward full infrastructure**

## Phase 1: Foundation Setup (Days 1-2)

### Prerequisites
- AWS CLI configured with appropriate permissions
- Node.js 18+ installed
- Git repository access
- AWS account with CDK bootstrapping completed

### Checkpoint 1.1: CDK Project Initialization (Day 1, 2-3 hours)

**Objective**: Create and validate basic CDK project structure

**Steps**:
```bash
# 1. Create infrastructure directory (adjacent to your main project)
cd /Users/rileymahoney/Documents/Workspace/
mkdir memory-book-infrastructure
cd memory-book-infrastructure

# 2. Initialize CDK project
npx aws-cdk init app --language typescript

# 3. Install additional dependencies
npm install @aws-cdk/aws-dynamodb @aws-cdk/aws-s3 @aws-cdk/aws-cloudfront @aws-cdk/aws-iam

# 4. Verify CDK installation
npx cdk --version
npx cdk synth

# 5. Configure CDK context (add to cdk.json)
# Edit cdk.json to add:
{
  "context": {
    "@aws-cdk/core:enableStackNameDuplicates": true,
    "@aws-cdk/core:stackRelativeExports": true
  }
}
```

**Validation Criteria**:
- [ ] `cdk synth` runs without errors
- [ ] CDK generates CloudFormation template
- [ ] All TypeScript compilation succeeds
- [ ] Git repository initialized with initial commit

**Rollback**: Delete directory and restart if validation fails

---

### Checkpoint 1.2: Minimal Stack Creation (Day 1-2, 3-4 hours)

**Objective**: Deploy a minimal stack with just the Users DynamoDB table

**Files to Create**:

**lib/memory-book-stack.ts**:
```typescript
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export interface MemoryBookStackProps extends cdk.StackProps {
  environment: 'staging' | 'production';
}

export class MemoryBookStack extends cdk.Stack {
  public readonly userTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props: MemoryBookStackProps) {
    super(scope, id, props);

    // Users Table - Minimal implementation
    this.userTable = new dynamodb.Table(this, 'UsersTable', {
      tableName: `${props.environment}-memorybook-users`,
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // CAUTION: Only for staging
    });

    // Add GSI for email lookup
    this.userTable.addGlobalSecondaryIndex({
      indexName: 'UserEmailIndex',
      partitionKey: { name: 'email', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Output
    new cdk.CfnOutput(this, 'UsersTableName', {
      value: this.userTable.tableName,
      exportName: `${this.stackName}-UsersTableName`,
    });
  }
}
```

**bin/memory-book.ts**:
```typescript
#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { MemoryBookStack } from '../lib/memory-book-stack';

const app = new cdk.App();

// Staging Stack Only (for now)
new MemoryBookStack(app, 'MemoryBookStaging', {
  environment: 'staging',
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
  },
  tags: {
    Environment: 'staging',
    Project: 'memory-book',
  },
});
```

**Deployment Commands**:
```bash
# 1. Bootstrap CDK (if not done)
npx cdk bootstrap

# 2. Review what will be deployed
npx cdk diff MemoryBookStaging

# 3. Deploy staging stack
npx cdk deploy MemoryBookStaging --require-approval never

# 4. Verify deployment
aws dynamodb describe-table --table-name staging-memorybook-users
```

**Validation Criteria**:
- [ ] Stack deploys successfully to AWS
- [ ] DynamoDB table exists in AWS Console
- [ ] Table has correct partition key (userId)
- [ ] GSI (UserEmailIndex) is active
- [ ] CloudFormation stack shows CREATE_COMPLETE

**Rollback Procedure**:
```bash
npx cdk destroy MemoryBookStaging --force
```

**Success Metrics**:
- Deployment time: < 5 minutes
- Table creation: successful
- No deployment errors

---

## Phase 2: Database Layer Completion (Days 3-4)

### Checkpoint 2.1: Complete DynamoDB Tables (Day 3, 3-4 hours)

**Objective**: Add Memorials and Media tables with essential GSIs

**Update lib/memory-book-stack.ts**:
```typescript
export class MemoryBookStack extends cdk.Stack {
  public readonly userTable: dynamodb.Table;
  public readonly memorialTable: dynamodb.Table;
  public readonly mediaTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props: MemoryBookStackProps) {
    super(scope, id, props);

    // Users Table (existing)
    this.createUsersTable(props);

    // Memorials Table
    this.createMemorialsTable(props);

    // Media Table
    this.createMediaTable(props);

    // Outputs
    this.createOutputs();
  }

  private createUsersTable(props: MemoryBookStackProps) {
    // Move existing Users table code here
  }

  private createMemorialsTable(props: MemoryBookStackProps) {
    this.memorialTable = new dynamodb.Table(this, 'MemorialsTable', {
      tableName: `${props.environment}-memorybook-memorials`,
      partitionKey: { name: 'memorialId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Owner Index
    this.memorialTable.addGlobalSecondaryIndex({
      indexName: 'OwnerIndex',
      partitionKey: { name: 'ownerUserId', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Visibility Index
    this.memorialTable.addGlobalSecondaryIndex({
      indexName: 'VisibilityIndex',
      partitionKey: { name: 'visibility', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });
  }

  private createMediaTable(props: MemoryBookStackProps) {
    this.mediaTable = new dynamodb.Table(this, 'MediaTable', {
      tableName: `${props.environment}-memorybook-media`,
      partitionKey: { name: 'memorialId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'mediaId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Uploader Index
    this.mediaTable.addGlobalSecondaryIndex({
      indexName: 'UploaderIndex',
      partitionKey: { name: 'uploadedByUserId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });
  }

  private createOutputs() {
    new cdk.CfnOutput(this, 'MemorialsTableName', {
      value: this.memorialTable.tableName,
      exportName: `${this.stackName}-MemorialsTableName`,
    });

    new cdk.CfnOutput(this, 'MediaTableName', {
      value: this.mediaTable.tableName,
      exportName: `${this.stackName}-MediaTableName`,
    });
  }
}
```

**Deployment**:
```bash
# Deploy updated stack
npx cdk diff MemoryBookStaging
npx cdk deploy MemoryBookStaging

# Verify all tables
aws dynamodb list-tables --query 'TableNames[?contains(@, `staging-memorybook`)]'
```

**Validation Criteria**:
- [ ] All three tables exist and are ACTIVE
- [ ] Each table has correct primary key structure
- [ ] All GSIs are ACTIVE
- [ ] No deployment errors

---

### Checkpoint 2.2: Advanced GSIs and Query Optimization (Day 4, 2-3 hours)

**Objective**: Add SearchIndex and MediaTypeIndex for optimized queries

**Add to createMemorialsTable method**:
```typescript
// Search Index for memorial search functionality
this.memorialTable.addGlobalSecondaryIndex({
  indexName: 'SearchIndex',
  partitionKey: { name: 'searchableText', type: dynamodb.AttributeType.STRING },
  projectionType: dynamodb.ProjectionType.ALL,
});
```

**Add to createMediaTable method**:
```typescript
// Media Type Index for filtering
this.mediaTable.addGlobalSecondaryIndex({
  indexName: 'MediaTypeIndex',
  partitionKey: { name: 'mediaType', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
  projectionType: dynamodb.ProjectionType.ALL,
});
```

**Testing Queries**:
```bash
# Create test items to verify GSIs work
aws dynamodb put-item \
  --table-name staging-memorybook-memorials \
  --item '{
    "memorialId": {"S": "test-memorial-1"},
    "ownerUserId": {"S": "test-user-1"},
    "visibility": {"S": "public"},
    "createdAt": {"S": "2024-01-01T00:00:00Z"},
    "searchableText": {"S": "john doe memorial"}
  }'

# Test SearchIndex query
aws dynamodb query \
  --table-name staging-memorybook-memorials \
  --index-name SearchIndex \
  --key-condition-expression "searchableText = :text" \
  --expression-attribute-values '{":text": {"S": "john doe memorial"}}'
```

**Validation Criteria**:
- [ ] SearchIndex is ACTIVE and queryable
- [ ] MediaTypeIndex is ACTIVE and queryable
- [ ] Test queries return expected results
- [ ] GSI creation completes within 10 minutes

---

## Phase 3: Storage & CDN Infrastructure (Days 5-6)

### Checkpoint 3.1: S3 Bucket Implementation (Day 5, 2-3 hours)

**Objective**: Add S3 bucket with proper CORS configuration

**Add to memory-book-stack.ts**:
```typescript
import * as s3 from 'aws-cdk-lib/aws-s3';

export class MemoryBookStack extends cdk.Stack {
  public readonly mediaBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: MemoryBookStackProps) {
    // ... existing code ...
    
    // S3 Bucket
    this.createS3Bucket(props);
  }

  private createS3Bucket(props: MemoryBookStackProps) {
    this.mediaBucket = new s3.Bucket(this, 'MediaBucket', {
      bucketName: `${props.environment}-memorybook-media-${this.region}`,
      cors: [
        {
          allowedOrigins: ['https://*.vercel.app', 'http://localhost:3000'],
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.POST,
            s3.HttpMethods.PUT,
          ],
          allowedHeaders: ['*'],
          maxAge: 3000,
        },
      ],
      versioned: false, // Enable in production later
      removalPolicy: cdk.RemovalPolicy.DESTROY, // CAUTION: Staging only
    });

    // Output
    new cdk.CfnOutput(this, 'MediaBucketName', {
      value: this.mediaBucket.bucketName,
      exportName: `${this.stackName}-MediaBucketName`,
    });
  }
}
```

**Testing S3 Upload**:
```bash
# Deploy
npx cdk deploy MemoryBookStaging

# Test bucket creation
aws s3 ls | grep staging-memorybook

# Test upload
echo "Hello World" > test-file.txt
aws s3 cp test-file.txt s3://staging-memorybook-media-us-east-1/test/

# Test download
aws s3 cp s3://staging-memorybook-media-us-east-1/test/test-file.txt downloaded-file.txt
cat downloaded-file.txt
```

**Validation Criteria**:
- [ ] S3 bucket exists and is accessible
- [ ] CORS configuration is correct
- [ ] File upload/download works via CLI
- [ ] Bucket naming follows convention

---

### Checkpoint 3.2: CloudFront Distribution (Day 6, 3-4 hours)

**Objective**: Add CloudFront CDN for global media delivery

**Add to memory-book-stack.ts**:
```typescript
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';

export class MemoryBookStack extends cdk.Stack {
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: MemoryBookStackProps) {
    // ... existing code ...
    
    // CloudFront Distribution
    this.createCloudFront(props);
  }

  private createCloudFront(props: MemoryBookStackProps) {
    this.distribution = new cloudfront.Distribution(this, 'MediaDistribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(this.mediaBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      additionalBehaviors: {
        '*.jpg': {
          origin: new origins.S3Origin(this.mediaBucket),
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED_FOR_UNCOMPRESSED_OBJECTS,
        },
        '*.png': {
          origin: new origins.S3Origin(this.mediaBucket),
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED_FOR_UNCOMPRESSED_OBJECTS,
        },
        '*.mp4': {
          origin: new origins.S3Origin(this.mediaBucket),
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED_FOR_UNCOMPRESSED_OBJECTS,
        },
      },
    });

    // Output
    new cdk.CfnOutput(this, 'CloudFrontDomain', {
      value: this.distribution.distributionDomainName,
      exportName: `${this.stackName}-CloudFrontDomain`,
    });
  }
}
```

**Testing CDN**:
```bash
# Deploy (CloudFront takes 10-15 minutes)
npx cdk deploy MemoryBookStaging

# Get CloudFront domain
CLOUDFRONT_DOMAIN=$(aws cloudformation describe-stacks \
  --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDomain`].OutputValue' \
  --output text)

# Upload test image
aws s3 cp test-image.jpg s3://staging-memorybook-media-us-east-1/test/

# Test CDN access (may take time for propagation)
curl -I https://$CLOUDFRONT_DOMAIN/test/test-image.jpg
```

**Validation Criteria**:
- [ ] CloudFront distribution deploys successfully
- [ ] Distribution status shows "Deployed"
- [ ] Files are accessible via CloudFront URL
- [ ] Cache behaviors are configured correctly
- [ ] HTTPS redirect works

**Note**: CloudFront deployment can take 15-20 minutes. Plan accordingly.

---

## Phase 4: Security & IAM Integration (Days 7-8)

### Checkpoint 4.1: IAM Role and Policies (Day 7, 3-4 hours)

**Objective**: Create comprehensive IAM role for Vercel with all required permissions

**Add to memory-book-stack.ts**:
```typescript
import * as iam from 'aws-cdk-lib/aws-iam';

export class MemoryBookStack extends cdk.Stack {
  public readonly vercelRole: iam.Role;

  constructor(scope: Construct, id: string, props: MemoryBookStackProps) {
    // ... existing code ...
    
    // IAM Role
    this.createIAMRole(props);
  }

  private createIAMRole(props: MemoryBookStackProps) {
    // Vercel Role for serverless functions
    this.vercelRole = new iam.Role(this, 'VercelRole', {
      roleName: `${props.environment}-memorybook-vercel-role`,
      assumedBy: new iam.WebIdentityPrincipal(
        'arn:aws:iam::vercel:oidc-provider'
      ),
      description: 'Role for Vercel serverless functions to access AWS resources',
      maxSessionDuration: cdk.Duration.hours(12),
    });

    // DynamoDB permissions - full read/write access
    [this.userTable, this.memorialTable, this.mediaTable].forEach((table) => {
      table.grantReadWriteData(this.vercelRole);
      
      // Grant GSI access
      this.vercelRole.addToPolicy(
        new iam.PolicyStatement({
          effect: iam.Effect.ALLOW,
          actions: ['dynamodb:Query', 'dynamodb:Scan'],
          resources: [`${table.tableArn}/index/*`],
        })
      );
    });

    // S3 permissions - comprehensive access
    this.mediaBucket.grantReadWrite(this.vercelRole);
    
    // Additional S3 permissions for presigned URLs
    this.vercelRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          's3:PutObjectAcl',
          's3:GetObjectAcl',
          's3:PutObjectTagging',
          's3:GetObjectTagging',
          's3:GetObjectVersion',
          's3:ListBucketVersions',
        ],
        resources: [
          this.mediaBucket.bucketArn,
          `${this.mediaBucket.bucketArn}/*`,
        ],
      })
    );

    // CloudFront permissions
    this.vercelRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'cloudfront:CreateInvalidation',
          'cloudfront:GetInvalidation',
          'cloudfront:ListInvalidations',
          'cloudfront:GetDistribution',
        ],
        resources: [
          this.distribution.distributionArn,
          `${this.distribution.distributionArn}/*`,
        ],
      })
    );

    // Output
    new cdk.CfnOutput(this, 'VercelRoleArn', {
      value: this.vercelRole.roleArn,
      exportName: `${this.stackName}-VercelRoleArn`,
    });
  }
}
```

**Testing IAM Permissions**:
```bash
# Deploy with IAM role
npx cdk deploy MemoryBookStaging

# Verify role creation
aws iam get-role --role-name staging-memorybook-vercel-role

# List attached policies
aws iam list-attached-role-policies --role-name staging-memorybook-vercel-role

# Test assume role (requires Vercel setup)
aws sts assume-role-with-web-identity \
  --role-arn "arn:aws:iam::ACCOUNT:role/staging-memorybook-vercel-role" \
  --role-session-name "test-session" \
  --web-identity-token "dummy-token"
```

**Validation Criteria**:
- [ ] IAM role created successfully
- [ ] All required policies attached
- [ ] Role can be assumed (when properly configured)
- [ ] Permissions scope is appropriate

---

### Checkpoint 4.2: Vercel Integration Setup (Day 8, 2-3 hours)

**Objective**: Configure environment variables and test Vercel integration

**Environment Variables Setup**:
```bash
# Get stack outputs
USERS_TABLE=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`UsersTableName`].OutputValue' --output text)

MEMORIALS_TABLE=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`MemorialsTableName`].OutputValue' --output text)

MEDIA_TABLE=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`MediaTableName`].OutputValue' --output text)

S3_BUCKET=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`MediaBucketName`].OutputValue' --output text)

CLOUDFRONT_DOMAIN=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDomain`].OutputValue' --output text)

VERCEL_ROLE_ARN=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging \
  --query 'Stacks[0].Outputs[?OutputKey==`VercelRoleArn`].OutputValue' --output text)

# Set Vercel environment variables (staging)
vercel env add AWS_REGION us-east-1 staging
vercel env add DYNAMO_USERS_TABLE_NAME $USERS_TABLE staging
vercel env add DYNAMO_MEMORIALS_TABLE_NAME $MEMORIALS_TABLE staging
vercel env add DYNAMO_MEDIA_TABLE_NAME $MEDIA_TABLE staging
vercel env add S3_BUCKET_NAME $S3_BUCKET staging
vercel env add CLOUDFRONT_DOMAIN $CLOUDFRONT_DOMAIN staging
vercel env add NEXT_PUBLIC_CLOUDFRONT_DOMAIN $CLOUDFRONT_DOMAIN staging

# NextAuth and Stripe (use your actual values)
vercel env add NEXTAUTH_URL https://staging-memorybook.vercel.app staging
vercel env add NEXTAUTH_SECRET "$(openssl rand -base64 32)" staging
vercel env add GOOGLE_CLIENT_ID "your-google-client-id" staging
vercel env add GOOGLE_CLIENT_SECRET "your-google-client-secret" staging
vercel env add STRIPE_SECRET_KEY "sk_test_..." staging
vercel env add STRIPE_WEBHOOK_SECRET "whsec_..." staging
vercel env add NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY "pk_test_..." staging
```

**Create Environment Validation Script**:
```bash
#!/bin/bash
# scripts/validate-env.sh

echo "🔍 Validating environment variables..."

# Check AWS resources exist
echo "Checking AWS resources..."
aws dynamodb describe-table --table-name $DYNAMO_USERS_TABLE_NAME > /dev/null
aws dynamodb describe-table --table-name $DYNAMO_MEMORIALS_TABLE_NAME > /dev/null
aws dynamodb describe-table --table-name $DYNAMO_MEDIA_TABLE_NAME > /dev/null
aws s3 ls s3://$S3_BUCKET_NAME/ > /dev/null

echo "✅ All AWS resources accessible"

# Test presigned URL generation (requires app running)
echo "Testing presigned URL generation..."
curl -X POST http://localhost:3000/api/media/upload \
  -H "Content-Type: application/json" \
  -d '{
    "fileName": "test.jpg",
    "fileType": "image/jpeg",
    "memorialId": "test-memorial"
  }'

echo "🎉 Environment validation completed"
```

**Validation Criteria**:
- [ ] All environment variables set in Vercel
- [ ] AWS resources accessible from application
- [ ] Presigned URL generation works
- [ ] No authentication/authorization errors

---

## Phase 5: Application Integration (Days 9-10)

### Checkpoint 5.1: Staging Deployment (Day 9, 3-4 hours)

**Objective**: Deploy application to Vercel staging and test core functionality

**Deploy to Vercel**:
```bash
# From your main MemoryBook project directory
cd /Users/rileymahoney/Documents/Workspace/memory-book

# Deploy to staging
vercel --target staging

# Wait for deployment to complete
# Test basic endpoints
curl -I https://staging-memorybook.vercel.app
curl -I https://staging-memorybook.vercel.app/api/auth/providers
```

**Test Core API Endpoints**:
```bash
# 1. Test authentication
curl -X GET https://staging-memorybook.vercel.app/api/auth/session

# 2. Test DynamoDB connectivity (may require auth)
curl -X GET "https://staging-memorybook.vercel.app/api/memorial/test-id" \
  -H "Authorization: Bearer test-token"

# 3. Test S3 presigned URL generation
curl -X POST "https://staging-memorybook.vercel.app/api/media/upload" \
  -H "Content-Type: application/json" \
  -d '{
    "fileName": "test-photo.jpg",
    "fileType": "image/jpeg",
    "memorialId": "test-memorial-123"
  }'

# 4. Test CloudFront access
curl -I https://$CLOUDFRONT_DOMAIN/test/test-file.jpg
```

**Basic Application Tests**:
```bash
# Test memorial creation flow (requires manual testing via browser)
# 1. Navigate to staging URL
# 2. Sign in with Google
# 3. Create a test memorial
# 4. Upload a test photo
# 5. Verify photo appears via CloudFront URL
```

**Validation Criteria**:
- [ ] Application deploys successfully to Vercel
- [ ] Google OAuth authentication works
- [ ] DynamoDB read/write operations succeed
- [ ] S3 presigned URL generation works
- [ ] Media uploads complete successfully
- [ ] CloudFront serves uploaded media

---

### Checkpoint 5.2: End-to-End Testing (Day 10, 3-4 hours)

**Objective**: Comprehensive testing of all application flows

**Create Test Suite Script**:
```bash
#!/bin/bash
# scripts/e2e-test.sh

set -e

STAGING_URL="https://staging-memorybook.vercel.app"

echo "🧪 Running end-to-end tests..."

# 1. Test authentication flow
echo "Testing authentication..."
curl -f $STAGING_URL/api/auth/providers > /dev/null
echo "✅ Auth providers accessible"

# 2. Test memorial creation API
echo "Testing memorial creation..."
# This would require valid auth token - implement based on your auth flow

# 3. Test media upload flow
echo "Testing media upload..."
UPLOAD_RESPONSE=$(curl -s -X POST "$STAGING_URL/api/media/upload" \
  -H "Content-Type: application/json" \
  -d '{
    "fileName": "test-memorial-photo.jpg",
    "fileType": "image/jpeg",
    "memorialId": "test-memorial-e2e",
    "contributorFirstName": "Test",
    "contributorLastName": "User"
  }')

# Check if response contains presigned URL
if echo "$UPLOAD_RESPONSE" | grep -q "presignedUrl"; then
  echo "✅ Presigned URL generation working"
else
  echo "❌ Presigned URL generation failed"
  exit 1
fi

# 4. Test search functionality
echo "Testing search..."
# Implement based on your search API

# 5. Test CloudFront delivery
echo "Testing CDN delivery..."
if curl -f -I https://$CLOUDFRONT_DOMAIN/ > /dev/null 2>&1; then
  echo "✅ CloudFront distribution accessible"
else
  echo "⚠️  CloudFront may still be deploying"
fi

echo "🎉 End-to-end testing completed"
```

**Performance Testing**:
```bash
# Basic load test
echo "Running basic load test..."
for i in {1..10}; do
  curl -s $STAGING_URL > /dev/null &
done
wait

# Test concurrent memorial operations
for i in {1..5}; do
  curl -s -X POST "$STAGING_URL/api/memorial/create" \
    -H "Content-Type: application/json" \
    -d "{\"firstName\": \"Test$i\", \"lastName\": \"Memorial\"}" &
done
wait
```

**Validation Criteria**:
- [ ] All API endpoints respond correctly
- [ ] Memorial creation and retrieval works
- [ ] Media upload and attribution works
- [ ] Search functionality operates
- [ ] Performance meets basic requirements
- [ ] Error handling works appropriately

---

## Phase 6: Production & Monitoring (Days 11-12)

### Checkpoint 6.1: Production Stack Deployment (Day 11, 4-5 hours)

**Objective**: Deploy production-ready infrastructure with enhanced features

**Update bin/memory-book.ts for Production**:
```typescript
// Add production stack
new MemoryBookStack(app, 'MemoryBookProduction', {
  environment: 'production',
  enableBackup: true,
  enableMonitoring: true,
  domainName: 'memorybook.com', // Replace with your domain
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
  },
  tags: {
    Environment: 'production',
    Project: 'memory-book',
    Owner: 'engineering',
  },
});
```

**Update Stack for Production Features**:
```typescript
// In createDynamoDBTables method, add production settings
private createDynamoDBTables(props: MemoryBookStackProps) {
  const billingMode = props.environment === 'production' 
    ? dynamodb.BillingMode.PROVISIONED 
    : dynamodb.BillingMode.PAY_PER_REQUEST;

  const removalPolicy = props.environment === 'production'
    ? cdk.RemovalPolicy.RETAIN
    : cdk.RemovalPolicy.DESTROY;

  // Users Table with production settings
  this.userTable = new dynamodb.Table(this, 'UsersTable', {
    tableName: `${props.environment}-memorybook-users`,
    partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
    billingMode,
    ...(props.environment === 'production' && {
      readCapacity: 5,
      writeCapacity: 5,
    }),
    pointInTimeRecovery: props.enableBackup,
    removalPolicy,
  });

  // Similar updates for memorialTable and mediaTable...
}

// In createS3Bucket method, add production settings
private createS3Bucket(props: MemoryBookStackProps) {
  this.mediaBucket = new s3.Bucket(this, 'MediaBucket', {
    bucketName: `${props.environment}-memorybook-media-${this.region}`,
    versioned: props.environment === 'production',
    lifecycleRules: props.environment === 'production' ? [
      {
        id: 'archive-old-versions',
        noncurrentVersionExpiration: cdk.Duration.days(90),
      },
    ] : [],
    removalPolicy: props.environment === 'production'
      ? cdk.RemovalPolicy.RETAIN
      : cdk.RemovalPolicy.DESTROY,
    // ... rest of configuration
  });
}
```

**Deploy Production Stack**:
```bash
# Review production changes carefully
npx cdk diff MemoryBookProduction

# Deploy production (requires approval)
npx cdk deploy MemoryBookProduction --require-approval broadening

# Verify production deployment
aws dynamodb list-tables --query 'TableNames[?contains(@, `production-memorybook`)]'
aws s3 ls | grep production-memorybook
```

**Validation Criteria**:
- [ ] Production stack deploys successfully
- [ ] All tables use provisioned billing
- [ ] S3 versioning enabled
- [ ] Point-in-time recovery enabled
- [ ] Backup policies in place
- [ ] Proper retention policies set

---

### Checkpoint 6.2: Monitoring and Final Validation (Day 12, 3-4 hours)

**Objective**: Set up comprehensive monitoring and perform final validation

**Add Monitoring to Stack**:
```typescript
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as logs from 'aws-cdk-lib/aws-logs';

private createMonitoring(props: MemoryBookStackProps) {
  if (!props.enableMonitoring) return;

  // SNS topic for alerts
  const alertsTopic = new sns.Topic(this, 'AlertsTopic', {
    displayName: `${props.environment}-memorybook-alerts`,
  });

  // DynamoDB alarms
  new cloudwatch.Alarm(this, 'HighDynamoDBErrors', {
    alarmName: `${props.environment}-memorybook-dynamodb-errors`,
    metric: this.userTable.metricThrottleEvents(),
    threshold: 5,
    evaluationPeriods: 2,
  });

  // S3 error alarms
  new cloudwatch.Alarm(this, 'HighS3Errors', {
    alarmName: `${props.environment}-memorybook-s3-errors`,
    metric: this.mediaBucket.metricBucketRequests(),
    threshold: 1000,
    evaluationPeriods: 3,
  });

  // Application error tracking via CloudWatch Logs
  const apiLogGroup = new logs.LogGroup(this, 'ApiLogGroup', {
    logGroupName: `/vercel/${props.environment}-memorybook-api`,
    retention: props.environment === 'production' 
      ? logs.RetentionDays.ONE_MONTH 
      : logs.RetentionDays.ONE_WEEK,
  });
}
```

**Run Final Validation Script**:
```bash
#!/bin/bash
# scripts/final-validation.sh

echo "🔍 Running final infrastructure validation..."

# Test both staging and production
for ENV in staging production; do
  echo "Testing $ENV environment..."
  
  STACK_NAME="MemoryBook${ENV^}"
  
  # Verify stack exists
  aws cloudformation describe-stacks --stack-name $STACK_NAME > /dev/null
  echo "✅ $ENV stack exists"
  
  # Test all resources
  USERS_TABLE=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
    --query 'Stacks[0].Outputs[?OutputKey==`UsersTableName`].OutputValue' --output text)
  
  aws dynamodb describe-table --table-name $USERS_TABLE > /dev/null
  echo "✅ $ENV DynamoDB tables accessible"
  
  S3_BUCKET=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
    --query 'Stacks[0].Outputs[?OutputKey==`MediaBucketName`].OutputValue' --output text)
  
  aws s3 ls s3://$S3_BUCKET/ > /dev/null
  echo "✅ $ENV S3 bucket accessible"
  
done

echo "🎉 All infrastructure validation completed successfully!"
```

**Production Environment Setup**:
```bash
# Set production environment variables
# (Similar to staging but with production values)
vercel env add AWS_REGION us-east-1 production
# ... (set all production environment variables)

# Deploy application to production
vercel --prod

# Run production smoke tests
curl -I https://memorybook.com
curl -I https://memorybook.com/api/auth/providers
```

**Validation Criteria**:
- [ ] Monitoring is active and functional
- [ ] Alarms trigger appropriately
- [ ] Production deployment successful
- [ ] All environment variables configured
- [ ] Smoke tests pass
- [ ] Documentation updated

---

## Final Success Checklist

### Infrastructure
- [ ] All DynamoDB tables active in staging and production
- [ ] S3 buckets configured with proper CORS and policies
- [ ] CloudFront distributions deployed and serving content
- [ ] IAM roles and policies properly configured
- [ ] Monitoring and alerting functional

### Application
- [ ] Staging environment fully functional
- [ ] Production environment deployed and tested
- [ ] Authentication flow working
- [ ] Memorial creation and management working
- [ ] Media upload and attribution working
- [ ] Search functionality operational

### Operations
- [ ] Environment variables properly configured
- [ ] Backup and disaster recovery in place
- [ ] Monitoring dashboards created
- [ ] Rollback procedures documented
- [ ] Cost monitoring set up

### Documentation
- [ ] Deployment procedures documented
- [ ] Environment setup guide created
- [ ] Troubleshooting guide prepared
- [ ] Monitoring runbook completed

---

## Quick Start Summary

For future deployments or team onboarding:

```bash
# 1. Prerequisites
npm install -g aws-cdk
aws configure
npx cdk bootstrap

# 2. Deploy infrastructure
git clone memory-book-infrastructure
cd memory-book-infrastructure
npm install
npx cdk deploy MemoryBookStaging

# 3. Configure application
vercel env add AWS_REGION us-east-1 staging
# ... (add all environment variables)

# 4. Deploy application
cd memory-book
vercel --target staging

# 5. Run validation
./scripts/validate-deployment.sh staging
```

This phased approach ensures reliable, incremental deployment with clear checkpoints and validation at each step.
