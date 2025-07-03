# Social Features Database Schema

## Overview

This document defines the database schema for the likes and comments system in MemoryBook. The schema follows DynamoDB single-table design patterns and integrates with the existing memorial and media structure.

## Table Structure

### Comments Table

Comments are stored using a composite key structure that allows efficient querying by memorial and media.

#### Primary Key Pattern
- **Partition Key (PK)**: `COMMENT#{memorialId}#{mediaId}`
- **Sort Key (SK)**: `COMMENT#{commentId}`

#### Schema Definition
```typescript
interface CommentRecord {
  // Primary Keys
  memorialId: string;          // Memorial identifier
  mediaId: string;             // Media item identifier
  commentId: string;           // UUID v4 for unique comment ID
  
  // Content
  content: string;             // Comment text (max 1000 chars)
  
  // User Attribution
  userId: string;              // NextAuth user ID
  userFirstName: string;       // User's first name
  userLastName: string;        // User's last name
  userEmail: string;           // User's email
  
  // Timestamps
  createdAt: string;           // ISO timestamp
  updatedAt: string;           // ISO timestamp
  
  // Status Management
  status: 'active' | 'deleted' | 'flagged';
  
  // Edit History
  editHistory?: EditHistoryEntry[];
  
  // Soft Delete
  deletedAt?: string;          // ISO timestamp if deleted
}
```

#### Example Records
```json
{
  "PK": "COMMENT#memorial_123#media_456",
  "SK": "COMMENT#comment_789",
  "memorialId": "memorial_123",
  "mediaId": "media_456",
  "commentId": "comment_789",
  "content": "Such a beautiful memory of grandpa!",
  "userId": "user_abc",
  "userFirstName": "Sarah",
  "userLastName": "Johnson",
  "userEmail": "sarah@example.com",
  "status": "active",
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-15T10:30:00Z"
}
```

### Likes Table

Likes use a composite key that ensures one like per user per media item.

#### Primary Key Pattern
- **Partition Key (PK)**: `LIKE#{memorialId}#{mediaId}`
- **Sort Key (SK)**: `LIKE#{userId}`

#### Schema Definition
```typescript
interface LikeRecord {
  // Primary Keys
  memorialId: string;          // Memorial identifier
  mediaId: string;             // Media item identifier
  userId: string;              // User identifier (sort key component)
  
  // User Attribution
  userFirstName: string;       // User's first name
  userLastName: string;        // User's last name
  userEmail: string;           // User's email
  
  // Timestamps
  createdAt: string;           // ISO timestamp
  
  // Status Management
  status: 'active' | 'removed';
  
  // Soft Delete
  removedAt?: string;          // ISO timestamp if removed
}
```

#### Example Records
```json
{
  "PK": "LIKE#memorial_123#media_456",
  "SK": "LIKE#user_abc",
  "memorialId": "memorial_123",
  "mediaId": "media_456",
  "userId": "user_abc",
  "userFirstName": "Sarah",
  "userLastName": "Johnson",
  "userEmail": "sarah@example.com",
  "status": "active",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

## Global Secondary Indexes (GSI)

### GSI1: User Activity Index
Enables querying all comments and likes by a specific user.

- **Partition Key**: `USER#{userId}`
- **Sort Key**: `COMMENT#{commentId}` or `LIKE#{memorialId}#{mediaId}`

#### Use Cases
- Get all comments by a user
- Get all likes by a user
- User activity timeline
- Content moderation by user

### GSI2: Memorial Activity Index
Enables querying all social activity within a memorial.

- **Partition Key**: `MEMORIAL#{memorialId}`
- **Sort Key**: `ACTIVITY#{timestamp}#{type}#{id}`

#### Use Cases
- Memorial-wide activity feed
- Recent activity notifications
- Memorial engagement analytics

## Query Patterns

### Comments Queries

#### Get Comments for Media Item
```typescript
{
  KeyConditionExpression: 'PK = :pk',
  ExpressionAttributeValues: {
    ':pk': 'COMMENT#memorial_123#media_456'
  },
  ScanIndexForward: false, // Latest first
  Limit: 20
}
```

#### Get User's Comments
```typescript
{
  IndexName: 'GSI1',
  KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
  ExpressionAttributeValues: {
    ':pk': 'USER#user_abc',
    ':sk': 'COMMENT#'
  }
}
```

### Likes Queries

#### Get Likes for Media Item
```typescript
{
  KeyConditionExpression: 'PK = :pk',
  ExpressionAttributeValues: {
    ':pk': 'LIKE#memorial_123#media_456'
  }
}
```

#### Check if User Liked Media
```typescript
{
  KeyConditionExpression: 'PK = :pk AND SK = :sk',
  ExpressionAttributeValues: {
    ':pk': 'LIKE#memorial_123#media_456',
    ':sk': 'LIKE#user_abc'
  }
}
```

#### Get Likes Count
```typescript
{
  KeyConditionExpression: 'PK = :pk',
  ExpressionAttributeValues: {
    ':pk': 'LIKE#memorial_123#media_456'
  },
  Select: 'COUNT'
}
```

## Data Validation Rules

### Comments
- **Content Length**: 1-1000 characters
- **Character Set**: All Unicode characters allowed (including emojis)
- **Rate Limiting**: Max 10 comments per user per hour
- **Edit Window**: 24 hours after creation

### Likes
- **Uniqueness**: One like per user per media item
- **Rate Limiting**: Max 100 likes per user per hour
- **Toggle Behavior**: Like/unlike without edit history

### User Attribution
- **Name Length**: 1-100 characters each
- **Email Format**: Valid email pattern required
- **Authentication**: Must have active NextAuth session

## Access Control

### Comments
- **Create**: Authenticated users with memorial access
- **Read**: All users with memorial access
- **Update**: Comment author only (within edit window)
- **Delete**: Comment author or memorial owner

### Likes
- **Create/Remove**: Authenticated users with memorial access
- **Read**: All users with memorial access

## Data Consistency

### Eventual Consistency
- Social counts may be temporarily inconsistent
- UI should handle optimistic updates with rollback
- Periodic reconciliation jobs recommended

### Atomic Operations
- Like toggle uses conditional writes
- Comment creation includes user validation
- Soft deletes maintain referential integrity

## Performance Considerations

### Hot Partitions
- Popular media items may create hot partitions
- Consider implementing partition key randomization for high-traffic memorials
- Monitor CloudWatch metrics for throttling

### Pagination
- Use LastEvaluatedKey for efficient pagination
- Limit results to 100 items per query
- Implement client-side caching for frequently accessed data

### Aggregation
- Likes/comments counts calculated on-demand
- Consider caching counts in MediaRecord for frequently accessed items
- Implement background jobs for count reconciliation

## Migration Strategy

### Phase 1: Schema Creation
1. Create new table structures
2. Deploy database client code
3. Test with sample data

### Phase 2: API Integration
1. Deploy API endpoints
2. Implement error handling
3. Add monitoring and logging

### Phase 3: UI Integration
1. Update media components
2. Add social features to memory wall
3. Implement real-time updates

### Phase 4: Optimization
1. Monitor performance metrics
2. Implement caching strategies
3. Add background processing

## Monitoring and Maintenance

### Key Metrics
- Comments per media item
- Likes per media item
- User engagement rates
- API response times
- Error rates

### Maintenance Tasks
- Cleanup soft-deleted records (after 30 days)
- Reconcile social counts weekly
- Monitor for spam/abuse patterns
- Update user attribution on profile changes

## Security Considerations

### Input Validation
- Sanitize comment content for XSS prevention
- Validate user permissions for all operations
- Implement rate limiting to prevent abuse

### Privacy
- Respect memorial privacy settings
- Handle user data according to GDPR requirements
- Implement right-to-be-forgotten for deleted users

### Spam Prevention
- Content filtering for inappropriate language
- Rate limiting on comment creation
- User reporting mechanisms

## Future Enhancements

### Advanced Features
- Comment threading/replies
- Emoji reactions beyond likes
- Rich text formatting in comments
- Image/video comments
- Social notifications

### Analytics
- Engagement scoring algorithms
- Popular content identification
- User behavior analysis
- Memorial activity insights

### Performance Optimizations
- Read replicas for high-traffic memorials
- CDN caching for social data
- Background processing for aggregations
- Real-time updates via WebSocket