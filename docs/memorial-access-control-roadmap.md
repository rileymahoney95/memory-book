# Memorial Access Control & Collaboration Roadmap

## Executive Summary

This roadmap outlines the implementation of comprehensive access control and collaboration features for MemoryBook's private memorials. The system will enable memorial owners to securely invite family members and friends to view and contribute to memorials while maintaining appropriate privacy controls.

## Core Objectives

1. **Role-Based Access Control**: Implement granular permissions (owner, contributor, viewer)
2. **Secure Invitation System**: Time-limited, cryptographically signed invite links
3. **Family Collaboration**: Enable multiple users to contribute content safely
4. **Privacy Protection**: Maintain memorial privacy while enabling controlled sharing
5. **User Experience**: Simple, grief-sensitive interface for managing access

---

## Phase 1: Foundation & Database Schema (Week 1-2)

### 1.1 Database Schema Updates

#### **Task 1.1.1: Extend MemorialRecord Interface**

- **File**: `src/lib/dynamo/types/memorial.record.ts`
- **Changes**:

  ```typescript
  interface MemorialContributor {
    userId: string;
    email: string;
    name: string;
    role: 'owner' | 'contributor' | 'viewer';
    invitedBy: string;
    invitedAt: string;
    acceptedAt?: string;
    status: 'pending' | 'accepted' | 'declined';
    permissions: {
      canUploadMedia: boolean;
      canEditContent: boolean;
      canInviteOthers: boolean;
      canViewPrivateContent: boolean;
    };
  }

  interface PendingInvite {
    inviteId: string;
    email: string;
    role: 'contributor' | 'viewer';
    token: string;
    invitedBy: string;
    invitedAt: string;
    expiresAt: string;
    message?: string;
    status: 'pending' | 'expired' | 'accepted' | 'declined';
  }

  // Add to MemorialRecord
  contributors?: MemorialContributor[];
  pendingInvites?: PendingInvite[];
  accessSettings?: {
    allowPublicViewing: boolean;
    allowGuestComments: boolean;
    requireApprovalForContributions: boolean;
    defaultContributorRole: 'contributor' | 'viewer';
  };
  ```

#### **Task 1.1.2: Create DynamoDB Access Patterns**

- **File**: `src/lib/dynamo/memorials-access-client.ts`
- **New Class**: `DynamoMemorialAccessClient`
- **Methods**:
  ```typescript
  async addContributor(memorialId: string, contributor: MemorialContributor)
  async removeContributor(memorialId: string, userId: string)
  async updateContributorRole(memorialId: string, userId: string, role: string)
  async getContributors(memorialId: string): Promise<MemorialContributor[]>
  async checkUserAccess(memorialId: string, userId: string): Promise<AccessLevel>
  async createInvite(memorialId: string, invite: PendingInvite)
  async getInvite(token: string): Promise<PendingInvite | null>
  async acceptInvite(token: string, userId: string)
  async declineInvite(token: string)
  async cleanupExpiredInvites(memorialId: string)
  ```

#### **Task 1.1.3: Update Memorial Validation Schemas**

- **File**: `src/lib/validation/memorial-schemas.ts`
- **Add**:

  ```typescript
  export const inviteContributorSchema = z.object({
    email: z.string().email('Invalid email address'),
    role: z.enum(['contributor', 'viewer']),
    message: z.string().max(500).optional(),
    permissions: z
      .object({
        canUploadMedia: z.boolean().default(true),
        canEditContent: z.boolean().default(false),
        canInviteOthers: z.boolean().default(false),
        canViewPrivateContent: z.boolean().default(true),
      })
      .optional(),
  });

  export const updateAccessSettingsSchema = z.object({
    allowPublicViewing: z.boolean().optional(),
    allowGuestComments: z.boolean().optional(),
    requireApprovalForContributions: z.boolean().optional(),
    defaultContributorRole: z.enum(['contributor', 'viewer']).optional(),
  });
  ```

### 1.2 Security Infrastructure

#### **Task 1.2.1: JWT Invite Token System**

- **File**: `src/lib/security/invite-tokens.ts`
- **Functions**:
  ```typescript
  export function generateInviteToken(payload: InviteTokenPayload): string;
  export function verifyInviteToken(token: string): InviteTokenPayload | null;
  export function isInviteTokenExpired(token: string): boolean;
  export function revokeInviteToken(token: string): void;
  ```

#### **Task 1.2.2: Access Control Utilities**

- **File**: `src/lib/auth/memorial-access.ts`
- **Functions**:
  ```typescript
  export async function checkMemorialAccess(
    memorialId: string,
    userId: string
  ): Promise<AccessResult>;
  export async function requireMemorialAccess(
    memorialId: string,
    userId: string,
    minRole: Role
  ): Promise<void>;
  export function hasPermission(
    contributor: MemorialContributor,
    permission: Permission
  ): boolean;
  export async function getEffectivePermissions(
    memorialId: string,
    userId: string
  ): Promise<PermissionSet>;
  ```

#### **Task 1.2.3: Environment Variables**

- **File**: `.env.local`
- **Add**:
  ```
  INVITE_TOKEN_SECRET=<secure-random-string-min-32-chars>
  INVITE_TOKEN_EXPIRY=604800  # 7 days in seconds
  EMAIL_SERVICE_API_KEY=<sendgrid-or-similar>
  ```

---

## Phase 2: Core API Development (Week 3-4)

### 2.1 Invitation Management APIs

#### **Task 2.1.1: Create Invitation API**

- **File**: `src/app/api/memorial/[id]/invite/route.ts`
- **Method**: `POST`
- **Functionality**:
  - Validate memorial ownership
  - Create secure invite token
  - Store pending invite in database
  - Send invitation email
  - Log security events

#### **Task 2.1.2: Accept Invitation API**

- **File**: `src/app/api/memorial/invite/[token]/accept/route.ts`
- **Method**: `POST`
- **Functionality**:
  - Verify token validity and expiration
  - Require user authentication
  - Add user as contributor
  - Remove pending invite
  - Redirect to memorial page

#### **Task 2.1.3: Manage Contributors API**

- **File**: `src/app/api/memorial/[id]/contributors/route.ts`
- **Methods**: `GET`, `PUT`, `DELETE`
- **Functionality**:
  - List all contributors (GET)
  - Update contributor roles (PUT)
  - Remove contributors (DELETE)
  - Owner-only access control

#### **Task 2.1.4: Invitation Status API**

- **File**: `src/app/api/memorial/[id]/invites/route.ts`
- **Methods**: `GET`, `DELETE`
- **Functionality**:
  - List pending invitations (GET)
  - Cancel/resend invitations (DELETE)
  - Cleanup expired invites

### 2.2 Access Control Middleware

#### **Task 2.2.1: Memorial Access Middleware**

- **File**: `src/lib/middleware/memorial-access.ts`
- **Functionality**:
  - Intercept all memorial-related requests
  - Validate user permissions
  - Inject access level into request context
  - Log access attempts

#### **Task 2.2.2: Update Existing APIs**

- **Files to Modify**:
  - `src/app/api/memorial/[id]/update/route.ts`
  - `src/app/api/memorial/photo-upload/route.ts`
  - `src/app/api/media/upload/route.ts`
- **Changes**:
  - Add contributor access validation
  - Check specific permissions (upload, edit, etc.)
  - Update logging to include access context

---

## Phase 3: User Interface Development (Week 5-6)

### 3.1 Invitation Management UI

#### **Task 3.1.1: Invite Contributors Modal**

- **File**: `src/app/components/memorial/invite-contributors-modal.tsx`
- **Features**:
  - Email input with validation
  - Role selection (contributor/viewer)
  - Permission checkboxes
  - Optional personal message
  - Bulk invite option (upload CSV)

#### **Task 3.1.2: Contributors Management Page**

- **File**: `src/app/(pages)/memorial/[id]/contributors/page.tsx`
- **Features**:
  - List all contributors with roles
  - Edit contributor permissions
  - Remove contributors
  - View pending invitations
  - Resend/cancel invitations

#### **Task 3.1.3: Access Settings Page**

- **File**: `src/app/(pages)/memorial/[id]/settings/access/page.tsx`
- **Features**:
  - Memorial visibility settings
  - Default permissions for new contributors
  - Public access controls
  - Guest comment settings

### 3.2 Invitation Flow UI

#### **Task 3.2.1: Invitation Landing Page**

- **File**: `src/app/(pages)/memorial/invite/[token]/page.tsx`
- **Features**:
  - Display memorial preview
  - Show invitation details
  - Handle authentication flow
  - Accept/decline buttons
  - Error handling for expired/invalid tokens

#### **Task 3.2.2: Invitation Email Template**

- **File**: `src/lib/email/templates/memorial-invitation.tsx`
- **Features**:
  - Respectful, grief-sensitive design
  - Memorial preview information
  - Clear call-to-action
  - Mobile-responsive HTML

#### **Task 3.2.3: Navigation Updates**

- **File**: `src/app/components/navigation/memorial-nav.tsx`
- **Changes**:
  - Add "Manage Access" tab for owners
  - Show contributor status for non-owners
  - Role-based tab visibility

### 3.3 Access Control Components

#### **Task 3.3.1: Permission Gate Component**

- **File**: `src/app/components/auth/permission-gate.tsx`
- **Usage**:
  ```tsx
  <PermissionGate memorialId={id} permission='canUploadMedia'>
    <UploadButton />
  </PermissionGate>
  ```

#### **Task 3.3.2: Role Badge Component**

- **File**: `src/app/components/memorial/role-badge.tsx`
- **Features**:
  - Display user's role in memorial
  - Visual distinction between roles
  - Tooltip with permissions explanation

#### **Task 3.3.3: Access Denied Page**

- **File**: `src/app/components/memorial/access-denied.tsx`
- **Features**:
  - Respectful messaging
  - Contact memorial owner option
  - Request access functionality

---

## Phase 4: Email & Notification System (Week 7)

### 4.1 Email Infrastructure

#### **Task 4.1.1: Email Service Integration**

- **File**: `src/lib/email/email-client.ts`
- **Integration**: SendGrid or AWS SES
- **Templates**:
  - Memorial invitation
  - Access granted confirmation
  - Contributor activity notifications
  - Memorial owner updates

#### **Task 4.1.2: Email Queue System**

- **File**: `src/lib/queue/email-queue.ts`
- **Features**:
  - Async email sending
  - Retry logic for failures
  - Rate limiting
  - Email delivery tracking

### 4.2 Notification Features

#### **Task 4.2.1: Activity Notifications**

- **File**: `src/lib/notifications/memorial-notifications.ts`
- **Events**:
  - New contributor added
  - Media uploaded by contributor
  - New comments/memories added
  - Memorial settings changed

#### **Task 4.2.2: Email Preferences**

- **File**: `src/app/(pages)/profile/notifications/page.tsx`
- **Settings**:
  - Memorial activity notifications
  - Invitation notifications
  - Weekly digest options
  - Unsubscribe functionality

---

## Phase 5: Security Hardening & Testing (Week 8)

### 5.1 Security Measures

#### **Task 5.1.1: Rate Limiting**

- **File**: `src/lib/security/rate-limiter.ts`
- **Limits**:
  - 5 invitations per memorial per hour
  - 10 access attempts per IP per minute
  - 100 API calls per user per hour

#### **Task 5.1.2: Audit Logging**

- **File**: `src/lib/audit/memorial-audit.ts`
- **Events to Log**:
  - Contributor additions/removals
  - Permission changes
  - Access denials
  - Invitation activities
  - Memorial setting changes

#### **Task 5.1.3: Data Validation**

- **Files**: All API routes
- **Enhancements**:
  - Strict input validation
  - SQL injection prevention
  - XSS protection
  - CSRF token validation

### 5.2 Testing Suite

#### **Task 5.2.1: Unit Tests**

- **Files**: `__tests__/memorial-access/`
- **Coverage**:
  - Access control functions
  - Token generation/validation
  - Permission checking
  - Database operations

#### **Task 5.2.2: Integration Tests**

- **Files**: `__tests__/api/memorial-access/`
- **Scenarios**:
  - Complete invitation flow
  - Role-based access enforcement
  - Token expiration handling
  - Email delivery verification

#### **Task 5.2.3: E2E Tests**

- **Files**: `cypress/e2e/memorial-collaboration/`
- **User Flows**:
  - Owner invites contributor
  - Contributor accepts invitation
  - Contributor uploads media
  - Permission changes take effect
  - Access denied scenarios

---

## Phase 6: Advanced Features (Week 9-10)

### 6.1 Enhanced Collaboration

#### **Task 6.1.1: Family Circles**

- **File**: `src/app/components/memorial/family-circles.tsx`
- **Features**:
  - Pre-defined family groups
  - Bulk invitation to circles
  - Circle management interface
  - Relationship mapping

#### **Task 6.1.2: Contribution Approval Workflow**

- **File**: `src/app/components/memorial/contribution-approval.tsx`
- **Features**:
  - Owner reviews contributions before publishing
  - Notification system for pending approvals
  - Batch approval interface
  - Contributor feedback system

#### **Task 6.1.3: Activity Feed**

- **File**: `src/app/components/memorial/activity-feed.tsx`
- **Features**:
  - Real-time updates of memorial activity
  - Filterable by contributor/activity type
  - Privacy-aware activity display
  - Weekly digest emails

### 6.2 Privacy Enhancements

#### **Task 6.2.1: Advanced Visibility Controls**

- **File**: `src/lib/privacy/visibility-engine.ts`
- **Features**:
  - Scheduled visibility changes
  - Content-specific privacy settings
  - Geographic access restrictions
  - Time-based access (service hours only)

#### **Task 6.2.2: Data Retention Policies**

- **File**: `src/lib/privacy/data-retention.ts`
- **Features**:
  - Automatic invite cleanup
  - Inactive contributor removal
  - Data export for families
  - Account deletion workflows

---

## Phase 7: Performance & Optimization (Week 11)

### 7.1 Database Optimization

#### **Task 7.1.1: Access Control Indexing**

- **DynamoDB Indexes**:
  - ContributorIndex: `PK=USER#{userId}, SK=MEMORIAL#{memorialId}`
  - InviteIndex: `PK=INVITE#{token}, SK=MEMORIAL#{memorialId}`
  - AccessIndex: `PK=MEMORIAL#{memorialId}, SK=ACCESS#{userId}`

#### **Task 7.1.2: Caching Strategy**

- **File**: `src/lib/cache/memorial-access-cache.ts`
- **Cache Keys**:
  - User permissions per memorial
  - Contributor lists
  - Access control settings
  - Invitation status

### 7.2 Performance Monitoring

#### **Task 7.2.1: Access Metrics**

- **File**: `src/lib/monitoring/access-metrics.ts`
- **Metrics**:
  - Average invitation acceptance rate
  - Time to accept invitations
  - Permission check latency
  - Contribution frequency by role

#### **Task 7.2.2: Error Tracking**

- **Integration**: Sentry or similar
- **Error Categories**:
  - Token validation failures
  - Permission denied events
  - Email delivery failures
  - Database access errors

---

## Phase 8: Documentation & Deployment (Week 12)

### 8.1 Documentation

#### **Task 8.1.1: User Documentation**

- **Files**: `docs/user-guides/`
- **Guides**:
  - How to invite family members
  - Understanding roles and permissions
  - Managing memorial privacy
  - Troubleshooting access issues

#### **Task 8.1.2: Developer Documentation**

- **Files**: `docs/development/`
- **Documentation**:
  - Access control architecture
  - API authentication patterns
  - Security considerations
  - Testing strategies

#### **Task 8.1.3: Admin Documentation**

- **Files**: `docs/admin/`
- **Documentation**:
  - Monitoring access patterns
  - Handling abuse reports
  - Data retention compliance
  - Security incident response

### 8.2 Deployment Strategy

#### **Task 8.2.1: Feature Flags**

- **Implementation**: LaunchDarkly or similar
- **Flags**:
  - Enable invitation system
  - Enable role-based access
  - Enable email notifications
  - Enable advanced privacy controls

#### **Task 8.2.2: Migration Strategy**

- **File**: `scripts/migrate-access-control.ts`
- **Process**:
  - Backfill contributor records for existing memorials
  - Update existing memorial permissions
  - Send notification to existing users
  - Gradual rollout to user segments

#### **Task 8.2.3: Rollback Plan**

- **Components**:
  - Database schema rollback scripts
  - Feature flag disable procedures
  - User communication plan
  - Support escalation procedures

---

## Dependencies & Prerequisites

### External Services

- **Email Service**: SendGrid, AWS SES, or Postmark
- **Feature Flags**: LaunchDarkly, Optimizely, or custom
- **Error Tracking**: Sentry, Bugsnag, or similar
- **Analytics**: PostHog, Mixpanel, or Google Analytics

### Technical Requirements

- **Node.js**: 18+ for crypto functions
- **Next.js**: 15+ for app router patterns
- **DynamoDB**: Updated permissions for new indexes
- **S3**: Cross-region access for global users
- **CloudFront**: Updated caching for API responses

### Team Resources

- **Backend Developer**: API development and security
- **Frontend Developer**: UI/UX implementation
- **DevOps Engineer**: Infrastructure and deployment
- **QA Engineer**: Testing and validation
- **Product Designer**: User experience design

---

## Risk Mitigation

### Technical Risks

1. **Token Security**: Use cryptographically secure tokens with proper rotation
2. **Database Performance**: Implement proper indexing and caching
3. **Email Deliverability**: Use reputable service with proper domain authentication
4. **Race Conditions**: Implement proper locking for concurrent access

### Product Risks

1. **User Confusion**: Extensive testing with grief-sensitive user groups
2. **Privacy Breaches**: Multiple layers of access validation
3. **Spam/Abuse**: Rate limiting and invitation approval workflows
4. **Family Conflicts**: Clear role hierarchies and dispute resolution

### Business Risks

1. **Support Load**: Comprehensive documentation and self-service tools
2. **Legal Compliance**: Data retention and privacy law compliance
3. **Cost Scaling**: Efficient caching and database design
4. **User Adoption**: Gradual rollout with extensive user education

---

## Success Metrics

### Technical Metrics

- **API Response Time**: <200ms for access checks
- **Email Delivery Rate**: >95% successful delivery
- **Error Rate**: <1% for access control operations
- **Database Performance**: <50ms query time

### Product Metrics

- **Invitation Acceptance Rate**: >60% within 7 days
- **Contributor Engagement**: >3 contributions per active contributor
- **User Satisfaction**: >4.5/5 for access control features
- **Support Tickets**: <5% related to access issues

### Business Metrics

- **Feature Adoption**: >40% of memorials use collaboration features
- **User Retention**: +15% for memorials with contributors
- **Premium Conversion**: +25% for collaborative features
- **Net Promoter Score**: Maintain >8.5 overall rating

---

## Post-Launch Roadmap

### Month 1-3: Optimization

- Performance monitoring and optimization
- User feedback integration
- Bug fixes and stability improvements
- Feature usage analytics

### Month 4-6: Enhancement

- Advanced permission granularity
- Bulk management tools
- Integration with calendar apps
- Mobile app optimization

### Month 7-12: Expansion

- Multi-language support
- Advanced family tree integration
- Enterprise features for funeral homes
- API for third-party integrations

This comprehensive roadmap provides a structured approach to implementing robust access control and collaboration features while maintaining MemoryBook's core values of respect, privacy, and family-centered design.
