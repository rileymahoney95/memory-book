# Likes and Comments System Implementation Plan

## Overview

This document outlines the complete implementation plan for adding likes and comments functionality to the MemoryBook memory wall. The system will allow users to like and comment on media items, with full CRUD operations (create, read, update, delete) for comments and toggle functionality for likes.

## Current State Analysis

### Existing Infrastructure
- **Memory Wall**: Fully functional with media display, filtering, and infinite scroll
- **Database**: DynamoDB single-table design with established patterns
- **Authentication**: NextAuth.js with Google OAuth
- **UI Framework**: shadcn/ui components with Tailwind CSS
- **API Patterns**: RESTful endpoints with proper validation and error handling

### Missing Components
- No database schema for likes/comments
- No API endpoints for social interactions
- Non-functional like/comment buttons (currently hardcoded to 0)
- No user interaction tracking beyond contributor attribution

## Phase 1: Database Schema Design

### 1.1 Comments Table Structure
Create new DynamoDB table entries following single-table pattern:

```typescript
// Comments: PK="COMMENT#${memorialId}#${mediaId}", SK="COMMENT#${commentId}"
interface CommentRecord {
  // Primary Keys
  memorialId: string;
  mediaId: string;
  commentId: string; // UUID v4
  
  // Content
  content: string; // Max 1000 characters
  
  // Attribution
  userId: string; // From NextAuth session
  userFirstName: string;
  userLastName: string;
  userEmail: string;
  
  // Timestamps
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  
  // Status
  status: 'active' | 'deleted' | 'flagged';
  
  // Metadata
  editHistory?: EditHistoryEntry[];
}

interface EditHistoryEntry {
  editedAt: string;
  previousContent: string;
}
```

### 1.2 Likes Table Structure
```typescript
// Likes: PK="LIKE#${memorialId}#${mediaId}", SK="LIKE#${userId}"
interface LikeRecord {
  // Primary Keys
  memorialId: string;
  mediaId: string;
  userId: string; // From NextAuth session
  
  // Attribution
  userFirstName: string;
  userLastName: string;
  
  // Timestamps
  createdAt: string; // ISO timestamp
  
  // Status
  status: 'active' | 'removed';
}
```

### 1.3 Global Secondary Index (GSI)
Create GSI for efficient querying:
- **GSI1**: PK="MEMORIAL#${memorialId}", SK="MEDIA#${mediaId}#COMMENT#${commentId}"
- **GSI2**: PK="USER#${userId}", SK="COMMENT#${commentId}" (for user's comment history)

## Phase 2: Database Client Implementation

### 2.1 Comments Client (`/src/lib/dynamo/comments-client.ts`)
```typescript
export class DynamoCommentsClient {
  // Create comment
  async createComment(params: CreateCommentParams): Promise<CommentRecord>
  
  // Get comments for media item (paginated)
  async getCommentsByMedia(params: GetCommentsParams): Promise<PaginatedComments>
  
  // Update comment content
  async updateComment(params: UpdateCommentParams): Promise<CommentRecord>
  
  // Delete comment (soft delete)
  async deleteComment(params: DeleteCommentParams): Promise<void>
  
  // Get user's comments (for moderation)
  async getCommentsByUser(params: GetUserCommentsParams): Promise<CommentRecord[]>
}
```

### 2.2 Likes Client (`/src/lib/dynamo/likes-client.ts`)
```typescript
export class DynamoLikesClient {
  // Toggle like (add/remove)
  async toggleLike(params: ToggleLikeParams): Promise<LikeToggleResult>
  
  // Get likes count for media item
  async getLikesCount(params: GetLikesCountParams): Promise<number>
  
  // Check if user has liked media item
  async hasUserLiked(params: HasUserLikedParams): Promise<boolean>
  
  // Get likes for media item (for showing who liked)
  async getLikesByMedia(params: GetLikesByMediaParams): Promise<LikeRecord[]>
}
```

### 2.3 Enhanced Media Client
Update existing `/src/lib/dynamo/media-client.ts`:
```typescript
// Add methods to existing DynamoMediaClient
async getMediaWithSocialCounts(params: GetMediaParams): Promise<MediaWithSocialData[]>

interface MediaWithSocialData extends MediaRecord {
  likesCount: number;
  commentsCount: number;
  userHasLiked: boolean; // For current user
}
```

## Phase 3: API Endpoints

### 3.1 Comments API Routes

#### 3.1.1 Create Comment
- **Route**: `POST /api/comments/[memorialId]/[mediaId]`
- **File**: `/src/app/api/comments/[memorialId]/[mediaId]/route.ts`
- **Validation**: Content length, user authentication, memorial access
- **Response**: Created comment with metadata

#### 3.1.2 Get Comments
- **Route**: `GET /api/comments/[memorialId]/[mediaId]`
- **Features**: Pagination, sorting by date
- **Response**: Paginated comments list

#### 3.1.3 Update Comment
- **Route**: `PUT /api/comments/[memorialId]/[mediaId]/[commentId]`
- **Validation**: User ownership, edit time limits
- **Response**: Updated comment with edit history

#### 3.1.4 Delete Comment
- **Route**: `DELETE /api/comments/[memorialId]/[mediaId]/[commentId]`
- **Validation**: User ownership or memorial owner
- **Response**: Success confirmation

### 3.2 Likes API Routes

#### 3.2.1 Toggle Like
- **Route**: `POST /api/likes/[memorialId]/[mediaId]/toggle`
- **File**: `/src/app/api/likes/[memorialId]/[mediaId]/toggle/route.ts`
- **Response**: New like status and updated count

#### 3.2.2 Get Likes Data
- **Route**: `GET /api/likes/[memorialId]/[mediaId]`
- **Response**: Count, user's like status, recent likers

### 3.3 Enhanced Media API
Update existing `/src/app/api/media/list/[id]/route.ts`:
- Include likes/comments counts in media list response
- Add user's like status for each media item

## Phase 4: UI Components

### 4.1 Like Button Component (`/src/components/social/like-button.tsx`)
```typescript
interface LikeButtonProps {
  memorialId: string;
  mediaId: string;
  initialLiked: boolean;
  initialCount: number;
  onCountChange?: (newCount: number) => void;
}

export function LikeButton({ ... }: LikeButtonProps) {
  // Features:
  // - Heart icon with filled/outline states
  // - Animated heart bounce on like
  // - Optimistic updates with rollback on error
  // - Loading states
  // - Accessibility support
}
```

### 4.2 Comments Section Component (`/src/components/social/comments-section.tsx`)
```typescript
interface CommentsSectionProps {
  memorialId: string;
  mediaId: string;
  initialComments: CommentRecord[];
  currentUser: User;
  maxDisplayComments?: number; // Show limited in card view
}

export function CommentsSection({ ... }: CommentsSectionProps) {
  // Features:
  // - Comment list with pagination
  // - Add comment form
  // - Edit/delete for user's comments
  // - "Show more" functionality
  // - Real-time updates
}
```

### 4.3 Comment Component (`/src/components/social/comment.tsx`)
```typescript
interface CommentProps {
  comment: CommentRecord;
  currentUser: User;
  onEdit?: (commentId: string, newContent: string) => void;
  onDelete?: (commentId: string) => void;
}

export function Comment({ ... }: CommentProps) {
  // Features:
  // - User avatar and name
  // - Comment content with line breaks
  // - Edit/delete buttons (for owner)
  // - Timestamp display
  // - Edit mode with save/cancel
}
```

### 4.4 Comments Modal Component (`/src/components/social/comments-modal.tsx`)
```typescript
interface CommentsModalProps {
  memorialId: string;
  mediaId: string;
  isOpen: boolean;
  onClose: () => void;
  mediaPreview?: MediaRecord;
}

export function CommentsModal({ ... }: CommentsModalProps) {
  // Features:
  // - Full-screen modal on mobile
  // - Side panel on desktop
  // - Media preview at top
  // - Full comments list with pagination
  // - Add comment form
  // - Keyboard navigation
}
```

### 4.5 Social Stats Component (`/src/components/social/social-stats.tsx`)
```typescript
interface SocialStatsProps {
  likesCount: number;
  commentsCount: number;
  compact?: boolean; // For card view vs full view
}

export function SocialStats({ ... }: SocialStatsProps) {
  // Features:
  // - Formatted counts (1K, 2.3K, etc.)
  // - Clickable to open likes/comments
  // - Responsive sizing
}
```

## Phase 5: Integration with Existing Components

### 5.1 Update Memory Wall Cards
Modify existing card components to include social features:

#### 5.1.1 Memory Card (`/src/components/memory-wall/memory-card.tsx`)
```typescript
// Add social controls to existing card
<div className="card-footer">
  <div className="social-controls">
    <LikeButton 
      memorialId={memorialId}
      mediaId={media.uuid}
      initialLiked={media.userHasLiked}
      initialCount={media.likesCount}
    />
    <button 
      onClick={() => setCommentsModalOpen(true)}
      className="comment-button"
    >
      <MessageCircle className="w-4 h-4" />
      <span>{media.commentsCount}</span>
    </button>
  </div>
  
  {/* Show recent comments preview */}
  {media.recentComments?.length > 0 && (
    <CommentsPreview 
      comments={media.recentComments}
      totalCount={media.commentsCount}
      onViewAll={() => setCommentsModalOpen(true)}
    />
  )}
</div>
```

#### 5.1.2 Memory Modal (`/src/components/memory-wall/memory-modal.tsx`)
```typescript
// Add full social features to modal view
<div className="modal-social">
  <div className="social-actions">
    <LikeButton {...likeProps} />
    <SocialStats 
      likesCount={media.likesCount}
      commentsCount={media.commentsCount}
    />
  </div>
  
  <CommentsSection
    memorialId={memorialId}
    mediaId={media.uuid}
    initialComments={media.comments || []}
    currentUser={currentUser}
  />
</div>
```

### 5.2 Update Themed Memory Wall
Modify `/src/app/(pages)/memorial/[id]/memories/themed-memory-wall.tsx`:

```typescript
// Enhanced data fetching
const fetchMemories = async () => {
  const response = await fetch(`/api/media/list/${memorialId}?includeSocial=true`);
  const data = await response.json();
  // Now includes likes/comments counts and user's like status
};

// Add social event handlers
const handleLikeChange = (mediaId: string, newCount: number) => {
  setMemories(prev => prev.map(memory => 
    memory.uuid === mediaId 
      ? { ...memory, likesCount: newCount }
      : memory
  ));
};
```

## Phase 6: Real-time Updates and Optimization

### 6.1 Optimistic Updates
- Like button updates immediately on click
- Comment appears instantly when submitted
- Rollback on API errors with user notification

### 6.2 Data Synchronization
- Periodic refresh of social counts
- WebSocket integration for real-time comments (future enhancement)
- Efficient caching strategies

### 6.3 Performance Optimization
- Lazy loading of comments (load on demand)
- Debounced API calls
- Efficient re-rendering with React.memo
- Virtualization for large comment lists

## Phase 7: Error Handling and Edge Cases

### 7.1 Network Error Handling
- Retry logic for failed API calls
- Offline state detection
- Clear error messages for users

### 7.2 Edge Cases
- Handle deleted users' comments
- Comment/like limits and rate limiting
- Memorial privacy settings
- Content moderation hooks

### 7.3 Data Integrity
- Atomic operations for like toggles
- Consistent counting across operations
- Cleanup of orphaned records

## Phase 8: Testing and Validation

### 8.1 Unit Tests
- Database client methods
- UI component behavior
- API endpoint validation
- Helper functions and utilities

### 8.2 Integration Tests
- Complete like/comment workflows
- Authentication and authorization
- Error handling scenarios
- Performance under load

### 8.3 User Experience Testing
- Mobile responsiveness
- Accessibility compliance
- Keyboard navigation
- Screen reader compatibility

## Phase 9: Security and Privacy

### 9.1 Authentication and Authorization
- Verify user permissions for all operations
- Memorial-level access control
- Comment ownership validation
- API rate limiting

### 9.2 Content Security
- XSS prevention in comments
- Content length limits
- Profanity filtering (optional)
- Spam detection

### 9.3 Data Privacy
- GDPR compliance for user data
- Right to be forgotten implementation
- Data retention policies
- Anonymous user handling

## Phase 10: Deployment and Monitoring

### 10.1 Database Migration
- Create new table structures
- Index creation and optimization
- Data migration scripts (if needed)
- Performance monitoring

### 10.2 API Deployment
- Gradual rollout of new endpoints
- Performance monitoring
- Error tracking and alerting
- Usage analytics

### 10.3 Frontend Deployment
- Feature flags for gradual rollout
- A/B testing infrastructure
- Performance monitoring
- User feedback collection

## Implementation Timeline

### Week 1-2: Database and API Foundation
- Phase 1: Database Schema Design
- Phase 2: Database Client Implementation
- Phase 3: API Endpoints

### Week 3-4: UI Components
- Phase 4: UI Components
- Phase 5: Integration with Existing Components

### Week 5-6: Polish and Testing
- Phase 6: Real-time Updates and Optimization
- Phase 7: Error Handling and Edge Cases
- Phase 8: Testing and Validation

### Week 7-8: Security and Deployment
- Phase 9: Security and Privacy
- Phase 10: Deployment and Monitoring

## Technical Dependencies

### New Dependencies
```json
{
  "react-use-gesture": "^9.1.3", // For swipe gestures
  "react-intersection-observer": "^9.4.0", // Already used
  "date-fns": "^2.29.3" // For timestamp formatting
}
```

### Development Dependencies
```json
{
  "@testing-library/react": "^13.4.0",
  "@testing-library/jest-dom": "^5.16.5",
  "@testing-library/user-event": "^14.4.3"
}
```

## Success Metrics

### User Engagement
- Like/comment interaction rates
- Time spent on memory wall
- Return visits to memorials
- User-generated content volume

### Technical Performance
- API response times (<200ms)
- Database query efficiency
- UI responsiveness
- Error rates (<1%)

### Business Impact
- Increased user retention
- Higher memorial engagement
- Positive user feedback
- Reduced support tickets

## Risk Assessment and Mitigation

### Technical Risks
- **Database Performance**: Implement efficient indexing and query optimization
- **API Scalability**: Use connection pooling and caching strategies
- **UI Performance**: Implement virtualization and lazy loading

### User Experience Risks
- **Complexity**: Maintain simple, intuitive interfaces
- **Privacy Concerns**: Clear privacy settings and controls
- **Grief Sensitivity**: Maintain respectful tone and design

### Business Risks
- **Feature Creep**: Stick to core functionality first
- **Timeline Delays**: Buffer time for testing and iteration
- **User Adoption**: Gradual rollout with feedback incorporation

## Post-Launch Enhancements

### Phase 11: Advanced Features (Future)
- Reply threads for comments
- Emoji reactions beyond likes
- Comment mentions and notifications
- Rich text formatting in comments
- Image/video comments
- Social sharing of memories

### Phase 12: Analytics and Insights
- Memorial engagement analytics
- User behavior tracking
- Social interaction patterns
- Content performance metrics

This comprehensive plan provides a structured approach to implementing a full-featured likes and comments system that seamlessly integrates with MemoryBook's existing architecture while maintaining the application's respectful, family-oriented nature.