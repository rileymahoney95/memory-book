# AWS CDK Execution Plan for MemoryBook

## Overview
This document provides the step-by-step execution plan for implementing the AWS CDK infrastructure outlined in `AWS_CF_CDK_PLAN.md`. This plan breaks down the work into manageable checkpoints over 12 days.

## Prerequisites
- AWS CLI configured with appropriate permissions
- Node.js 18+ installed
- CDK v2 installed globally (`npm install -g aws-cdk`)
- Git repository access
- Vercel CLI installed and configured

## Project Structure
```
/Users/rileymahoney/Documents/Workspace/
├── memory-book/                    # Main application (existing)
└── memory-book-infrastructure/     # CDK infrastructure (to be created)
```

---

## Phase 1: Foundation Setup (Days 1-2)

### ✅ Checkpoint 1.1: CDK Project Initialization
**Duration**: 2-3 hours  
**Objective**: Create and validate basic CDK project structure

#### Tasks:
1. **Create infrastructure directory**
   ```bash
   cd /Users/rileymahoney/Documents/Workspace/
   mkdir memory-book-infrastructure
   cd memory-book-infrastructure
   ```

2. **Initialize CDK project**
   ```bash
   npx aws-cdk init app --language typescript
   npm install aws-cdk-lib@^2.177.0 constructs@^10.4.2
   ```

3. **Update CDK context in cdk.json**
   ```json
   {
     "app": "npx ts-node --prefer-ts-exts bin/memory-book.ts",
     "context": {
       "@aws-cdk/core:enableStackNameDuplicates": true,
       "@aws-cdk/core:stackRelativeExports": true,
       "@aws-cdk/aws-s3:createDefaultLoggingPolicy": true
     }
   }
   ```

4. **Bootstrap CDK (if needed)**
   ```bash
   npx cdk bootstrap aws://ACCOUNT-NUMBER/us-east-1
   ```

#### Validation Criteria:
- [ ] `npx cdk synth` runs without errors
- [ ] CDK generates CloudFormation template
- [ ] TypeScript compilation succeeds
- [ ] Git repository initialized

#### Rollback:
Delete directory and restart if validation fails

---

### ✅ Checkpoint 1.2: Minimal Stack Creation
**Duration**: 3-4 hours  
**Objective**: Deploy minimal stack with Users DynamoDB table

#### Tasks:
1. **Create basic stack structure**
   - `lib/memory-book-stack.ts` - Main stack class
   - `bin/memory-book.ts` - CDK app entry point
   - Basic Users table with UserEmailIndex GSI

2. **Deploy staging stack**
   ```bash
   npx cdk diff MemoryBookStaging
   npx cdk deploy MemoryBookStaging --require-approval never
   ```

3. **Validate deployment**
   ```bash
   aws dynamodb describe-table --table-name staging-memorybook-users
   aws dynamodb describe-table --table-name staging-memorybook-users --query 'Table.GlobalSecondaryIndexes[?IndexName==`UserEmailIndex`]'
   ```

#### Validation Criteria:
- [ ] Stack deploys successfully to AWS
- [ ] DynamoDB table exists with correct partition key (userId)
- [ ] UserEmailIndex GSI is ACTIVE
- [ ] CloudFormation stack shows CREATE_COMPLETE

#### Files Created:
- `lib/memory-book-stack.ts`
- `bin/memory-book.ts`
- `package.json` (updated dependencies)

---

## Phase 2: Database Layer Completion (Days 3-4)

### ✅ Checkpoint 2.1: Complete DynamoDB Tables
**Duration**: 3-4 hours  
**Objective**: Add Memorials and Media tables with essential GSIs

#### Tasks:
1. **Update stack to include all tables**
   - Add Memorials table (PK: memorialId)
   - Add Media table (PK: memorialId, SK: mediaId)
   - Add essential GSIs: OwnerIndex, VisibilityIndex, UploaderIndex

2. **Refactor stack organization**
   - Extract table creation into private methods
   - Organize outputs and exports

3. **Deploy and validate**
   ```bash
   npx cdk deploy MemoryBookStaging
   aws dynamodb list-tables --query 'TableNames[?contains(@, `staging-memorybook`)]'
   ```

#### Validation Criteria:
- [ ] All three tables exist and are ACTIVE
- [ ] Each table has correct primary key structure
- [ ] Essential GSIs are ACTIVE
- [ ] No deployment errors

---

### ✅ Checkpoint 2.2: Advanced GSIs and Query Optimization
**Duration**: 2-3 hours  
**Objective**: Add SearchIndex and MediaTypeIndex for optimized queries

#### Tasks:
1. **Add advanced GSIs**
   - SearchIndex on Memorials table (PK: searchableText)
   - MediaTypeIndex on Media table (PK: mediaType, SK: createdAt)

2. **Test query patterns**
   ```bash
   # Test SearchIndex
   aws dynamodb put-item --table-name staging-memorybook-memorials --item '{...}'
   aws dynamodb query --table-name staging-memorybook-memorials --index-name SearchIndex --key-condition-expression "searchableText = :text" --expression-attribute-values '{":text": {"S": "test memorial"}}'
   ```

#### Validation Criteria:
- [ ] SearchIndex is ACTIVE and queryable
- [ ] MediaTypeIndex is ACTIVE and queryable
- [ ] Test queries return expected results
- [ ] GSI creation completes within 10 minutes

---

## Phase 3: Storage & CDN Infrastructure (Days 5-6)

### ✅ Checkpoint 3.1: S3 Bucket Implementation
**Duration**: 2-3 hours  
**Objective**: Add S3 bucket with proper CORS configuration

#### Tasks:
1. **Add S3 bucket to stack**
   - Configure CORS for Vercel domains and localhost
   - Set proper bucket policies
   - Configure lifecycle rules for staging

2. **Test S3 operations**
   ```bash
   aws s3 ls | grep staging-memorybook
   echo "Hello World" > test-file.txt
   aws s3 cp test-file.txt s3://staging-memorybook-media-us-east-1/test/
   aws s3 cp s3://staging-memorybook-media-us-east-1/test/test-file.txt downloaded-file.txt
   ```

#### Validation Criteria:
- [ ] S3 bucket exists and is accessible
- [ ] CORS configuration allows Vercel domains
- [ ] File upload/download works via CLI
- [ ] Bucket naming follows convention

---

### ✅ Checkpoint 3.2: CloudFront Distribution
**Duration**: 3-4 hours (includes 15-20 min CloudFront deployment)  
**Objective**: Add CloudFront CDN for global media delivery

#### Tasks:
1. **Add CloudFront distribution**
   - Configure S3 origin
   - Set up optimized cache behaviors for different file types
   - Configure HTTPS redirect and security policies

2. **Test CDN functionality**
   ```bash
   # Upload test file
   aws s3 cp test-image.jpg s3://staging-memorybook-media-us-east-1/test/
   
   # Test CloudFront access
   CLOUDFRONT_DOMAIN=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDomain`].OutputValue' --output text)
   curl -I https://$CLOUDFRONT_DOMAIN/test/test-image.jpg
   ```

#### Validation Criteria:
- [ ] CloudFront distribution deploys successfully
- [ ] Distribution status shows "Deployed"
- [ ] Files accessible via CloudFront URL
- [ ] Cache behaviors configured correctly
- [ ] HTTPS redirect works

**Note**: CloudFront deployment takes 15-20 minutes

---

## Phase 4: Security & IAM Integration (Days 7-8)

### ✅ Checkpoint 4.1: IAM Role and Policies
**Duration**: 3-4 hours  
**Objective**: Create comprehensive IAM role for Vercel

#### Tasks:
1. **Create Vercel IAM role**
   - Web identity provider for Vercel OIDC
   - Comprehensive DynamoDB permissions (tables + GSIs)
   - S3 permissions for presigned URLs and metadata
   - CloudFront permissions for invalidation

2. **Test role permissions**
   ```bash
   aws iam get-role --role-name staging-memorybook-vercel-role
   aws iam list-attached-role-policies --role-name staging-memorybook-vercel-role
   ```

#### Validation Criteria:
- [ ] IAM role created successfully
- [ ] All required policies attached
- [ ] Role can be assumed (when properly configured)
- [ ] Permissions scope follows least privilege

---

### ✅ Checkpoint 4.2: Vercel Integration Setup
**Duration**: 2-3 hours  
**Objective**: Configure environment variables and test integration

#### Tasks:
1. **Extract stack outputs**
   ```bash
   USERS_TABLE=$(aws cloudformation describe-stacks --stack-name MemoryBookStaging --query 'Stacks[0].Outputs[?OutputKey==`UsersTableName`].OutputValue' --output text)
   # ... extract all outputs
   ```

2. **Set Vercel environment variables**
   ```bash
   vercel env add AWS_REGION us-east-1 staging
   vercel env add DYNAMO_USERS_TABLE_NAME $USERS_TABLE staging
   # ... set all environment variables
   ```

3. **Create validation script**
   - Script to verify all environment variables
   - Test AWS resource accessibility

#### Validation Criteria:
- [ ] All environment variables set in Vercel
- [ ] AWS resources accessible from application
- [ ] Environment validation script passes
- [ ] No authentication/authorization errors

---

## Phase 5: Application Integration (Days 9-10)

### ✅ Checkpoint 5.1: Staging Deployment
**Duration**: 3-4 hours  
**Objective**: Deploy application to Vercel staging and test core functionality

#### Tasks:
1. **Deploy to Vercel staging**
   ```bash
   cd /Users/rileymahoney/Documents/Workspace/memory-book
   vercel --target staging
   ```

2. **Test core API endpoints**
   ```bash
   curl -I https://staging-memorybook.vercel.app
   curl -I https://staging-memorybook.vercel.app/api/auth/providers
   # Test presigned URL generation
   curl -X POST "https://staging-memorybook.vercel.app/api/media/upload" -H "Content-Type: application/json" -d '{...}'
   ```

#### Validation Criteria:
- [ ] Application deploys successfully to Vercel
- [ ] Google OAuth authentication works
- [ ] DynamoDB read/write operations succeed
- [ ] S3 presigned URL generation works
- [ ] Media uploads complete successfully
- [ ] CloudFront serves uploaded media

---

### ✅ Checkpoint 5.2: End-to-End Testing
**Duration**: 3-4 hours  
**Objective**: Comprehensive testing of all application flows

#### Tasks:
1. **Create comprehensive test suite**
   - Authentication flow testing
   - Memorial creation and retrieval
   - Media upload with contributor attribution
   - Search functionality
   - Error handling

2. **Performance testing**
   ```bash
   # Basic load test
   for i in {1..10}; do curl -s $STAGING_URL > /dev/null & done
   wait
   ```

#### Validation Criteria:
- [ ] All API endpoints respond correctly
- [ ] Memorial creation and retrieval works
- [ ] Media upload and attribution works
- [ ] Search functionality operates
- [ ] Performance meets basic requirements
- [ ] Error handling works appropriately

---

## Phase 6: Production & Monitoring (Days 11-12)

### ✅ Checkpoint 6.1: Production Stack Deployment
**Duration**: 4-5 hours  
**Objective**: Deploy production-ready infrastructure

#### Tasks:
1. **Update stack for production features**
   - Provisioned billing mode for DynamoDB
   - S3 versioning and lifecycle rules
   - Point-in-time recovery for tables
   - Enhanced backup policies

2. **Deploy production stack**
   ```bash
   npx cdk diff MemoryBookProduction
   npx cdk deploy MemoryBookProduction --require-approval broadening
   ```

3. **Configure production environment**
   - Set production environment variables in Vercel
   - Deploy application to production

#### Validation Criteria:
- [ ] Production stack deploys successfully
- [ ] All tables use provisioned billing
- [ ] S3 versioning enabled
- [ ] Point-in-time recovery enabled
- [ ] Backup policies in place

---

### ✅ Checkpoint 6.2: Monitoring and Final Validation
**Duration**: 3-4 hours  
**Objective**: Set up monitoring and perform final validation

#### Tasks:
1. **Implement monitoring**
   - CloudWatch alarms for DynamoDB, S3, CloudFront
   - Log groups for Pino structured logging
   - Error rate and fatal error alarms
   - Monitoring dashboard

2. **Final validation**
   ```bash
   ./scripts/final-validation.sh staging
   ./scripts/final-validation.sh production
   ```

3. **Documentation**
   - Update deployment procedures
   - Create troubleshooting guide
   - Document rollback procedures

#### Validation Criteria:
- [ ] Monitoring is active and functional
- [ ] Alarms trigger appropriately
- [ ] Production deployment successful
- [ ] All environment variables configured
- [ ] Smoke tests pass
- [ ] Documentation updated

---

## Success Metrics

### Infrastructure Checklist
- [ ] All DynamoDB tables active in staging and production
- [ ] S3 buckets configured with proper CORS and policies
- [ ] CloudFront distributions deployed and serving content
- [ ] IAM roles and policies properly configured
- [ ] Monitoring and alerting functional

### Application Checklist
- [ ] Staging environment fully functional
- [ ] Production environment deployed and tested
- [ ] Authentication flow working
- [ ] Memorial creation and management working
- [ ] Media upload and attribution working
- [ ] Search functionality operational

### Operations Checklist
- [ ] Environment variables properly configured
- [ ] Backup and disaster recovery in place
- [ ] Monitoring dashboards created
- [ ] Rollback procedures documented
- [ ] Cost monitoring set up

---

## Quick Reference Commands

### Development Commands
```bash
# CDK commands
npx cdk synth                              # Generate CloudFormation
npx cdk diff MemoryBookStaging            # Show changes
npx cdk deploy MemoryBookStaging          # Deploy staging
npx cdk deploy MemoryBookProduction       # Deploy production
npx cdk destroy MemoryBookStaging         # Destroy staging

# AWS validation
aws dynamodb list-tables --query 'TableNames[?contains(@, `staging-memorybook`)]'
aws s3 ls | grep memorybook
aws cloudformation describe-stacks --stack-name MemoryBookStaging

# Vercel commands
vercel env ls staging                      # List staging env vars
vercel --target staging                    # Deploy to staging
vercel --prod                             # Deploy to production
```

### Emergency Rollback
```bash
# Rollback application
vercel rollback --target staging
vercel rollback --target production

# Rollback infrastructure
npx cdk destroy MemoryBookStaging --force
npx cdk destroy MemoryBookProduction --force
```

---

## Next Steps After Completion

1. **Monitor costs** - Set up AWS Cost Explorer alerts
2. **Security review** - Regular IAM and bucket policy audits
3. **Performance optimization** - CloudWatch insights and optimization
4. **Disaster recovery testing** - Regular backup and restore tests
5. **Documentation maintenance** - Keep runbooks updated

This execution plan provides a clear path to implement the comprehensive AWS infrastructure for MemoryBook while maintaining quality and reliability at each checkpoint.