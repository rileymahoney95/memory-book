# System Patterns: MemoryBook

## Overall Architecture

### Technology Stack

- **Frontend**: Next.js 15 with React 19, TypeScript, Tailwind CSS
- **Authentication**: NextAuth.js with Google OAuth and email/password providers
- **Database**: AWS DynamoDB for all application data
- **File Storage**: AWS S3 for media files with presigned URL uploads
- **Payment Processing**: Stripe for subscription management
- **Deployment**: Vercel (assumed) with serverless functions
- **Additional Services**: AWS Lambda layers for extended functionality

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (Next.js)                     │
├─────────────────────────────────────────────────────────────┤
│  Pages    │  Components  │  API Routes  │  Client Utils    │
│  - Auth   │  - Memorial  │  - Media     │  - S3 Client     │
│  - Dash   │  - Upload    │  - Auth      │  - DynamoDB      │
│  - Mem    │  - Gallery   │  - Payment   │  - Validation    │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Backend Services                         │
├─────────────────────────────────────────────────────────────┤
│     NextAuth      │     S3 Storage    │    DynamoDB        │
│  - Google OAuth   │  - Presigned URLs │  - Users           │
│  - Session Mgmt   │  - Media Upload   │  - Memorials       │
│  - User Profile   │  - File Validation│  - Media Metadata  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  External Services                          │
├─────────────────────────────────────────────────────────────┤
│      Stripe       │       AWS         │     Email          │
│  - Subscriptions  │  - S3 Buckets     │  - Notifications   │
│  - Payment Intents│  - DynamoDB Tables│  - Invitations     │
│  - Webhooks       │  - IAM Roles      │  - Confirmations   │
└─────────────────────────────────────────────────────────────┘
```

## Key Design Patterns

### 1. Server Components + Client Components Pattern

- **Server Components**: Data fetching, authentication checks, initial page rendering
- **Client Components**: Interactive UI, form handling, media uploads
- **Boundary**: Clear separation between server and client logic

### 2. API Route Organization

```
/api/
├── auth/                 # NextAuth configuration
├── users/               # User management
├── memorials/           # Memorial CRUD operations
├── media/
│   ├── upload/         # Media upload presigned URLs
│   ├── delete/         # Media deletion
│   └── metadata/       # Media information retrieval
└── payments/           # Stripe integration
```

### 3. Data Layer Pattern

- **Repository Pattern**: Abstract data access through service classes
- **Single Responsibility**: Each service handles one data type (User, Memorial, Media)
- **Error Handling**: Consistent error responses across all API routes

### 4. Authentication Pattern ⭐ **UPDATED**

```typescript
// UUID-based authentication with NextAuth (IMPLEMENTED)
const session = await getServerSession(authOptions);
if (!session?.user?.id) {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

// User creation flow (IMPLEMENTED)
// 1. User signs in with Google OAuth
// 2. signIn callback creates user in DynamoDB with UUID
// 3. session callback adds userId to session
// 4. All subsequent requests use session.user.id for authorization
```

### 5. Media Upload Pattern ⭐ **FULLY OPERATIONAL**

```typescript
// Presigned URL pattern for secure direct S3 uploads
1. Client requests upload URL with metadata
2. Server validates request and generates presigned URL with proper Fields
3. Client uploads directly to S3 using presigned URL fields
4. Client handles multiple success status codes (200, 201, 204)
5. Server stores media metadata in DynamoDB
```

**Critical Implementation Details** ✅:

```typescript
// Server-side: Ensure Content-Type is included in Fields
const { url, fields } = await createPresignedPost(this.s3Client, {
  Bucket: this.bucket,
  Key: key,
  Fields: {
    'Content-Type': contentType, // Essential for policy compliance
  },
  Conditions: [
    ['content-length-range', 0, FILE_SIZE_LIMITS[mediaType]],
    ['eq', '$Content-Type', contentType],
  ],
  Expires: 3600,
});

// Client-side: Use only presigned URL fields, handle all success codes
const formData = new FormData();
Object.entries(fields).forEach(([fieldName, value]) => {
  formData.append(fieldName, value as string);
});
formData.append('file', file);

// Handle all S3 success response codes
if (xhr.status === 200 || xhr.status === 201 || xhr.status === 204) {
  // Upload successful
}
```

## Database Schema Design ⭐ **IMPLEMENTED**

### DynamoDB Table Structure

#### Users Table ✅ **WORKING**

```typescript
{
  // Primary Key
  userId: string, // UUID generated by crypto.randomUUID()

  // User Information
  email: string,
  name: string,
  role: 'admin' | 'user',
  profilePhoto?: string,
  createdAt: timestamp,

  // Note: EmailIndex GSI recommended for production performance
  // Currently using scan operation for email lookup (works but inefficient)
}
```

#### Memorials Table ✅ **IMPLEMENTED**

```typescript
{
  // Primary Key
  memorialId: string, // UUID

  // Memorial Details
  firstName: string,
  middleName?: string,
  lastName: string,
  dateOfBirth?: string,
  dateOfDeath?: string,
  shortBio?: string,
  obituary?: string,

  // Media
  memorialPhoto?: string, // S3 signed URL
  memorialPhotoKey?: string, // S3 key for reference
  coverPhotos?: string[], // Array of signed URLs
  coverPhotoKeys?: string[], // Array of S3 keys

  // Ownership and Access ⭐ **FIXED TO USE UUIDs**
  ownerUserId: string, // UUID of user who created the memorial
  slug: string,

  // Configuration
  status: MemorialStatus,
  visibility: MemorialVisibility,
  memorialType: string,

  // Service Information
  serviceDate?: string,
  serviceCaption?: string,
  location?: string,
  serviceUrl?: string,

  // Metadata
  createdAt: timestamp,
  paymentInfo?: PaymentInfo
}
```

#### Memorial Contributors

```typescript
{
  PK: "MEMORIAL#${memorialId}",
  SK: "CONTRIBUTOR#${userId}",
  userId: string,
  role: 'owner' | 'contributor' | 'viewer',
  invitedBy: string,
  invitedAt: timestamp,
  acceptedAt?: timestamp
}
```

#### Media Metadata

```typescript
{
  PK: "MEMORIAL#${memorialId}",
  SK: "MEDIA#${mediaId}",
  mediaId: string,
  filename: string,
  originalFilename: string,
  contentType: string,
  mediaType: 'image' | 'video' | 'document',
  fileSize: number,
  s3Key: string,
  s3Url: string,
  uploadedBy: string,
  uploadedAt: timestamp,
  caption?: string,
  tags?: string[]
}
```

## Component Architecture Patterns

### 1. Compound Component Pattern

```typescript
// Memorial Gallery with flexible composition
<MemorialGallery>
  <MemorialGallery.Header />
  <MemorialGallery.Filters />
  <MemorialGallery.Grid />
  <MemorialGallery.Lightbox />
</MemorialGallery>
```

### 2. Custom Hooks Pattern

```typescript
// Reusable stateful logic
const useMemorialData = (memorialId: string) => {
  // Data fetching, caching, and state management
};

const useMediaUpload = (memorialId: string) => {
  // Upload progress, error handling, success callbacks
};
```

### 3. Provider Pattern

```typescript
// Context for shared state
<MemorialProvider memorialId={memorialId}>
  <MemorialHeader />
  <MediaGallery />
  <Contributors />
</MemorialProvider>
```

## Security Patterns

### 1. Authorization Layers

- **Route Level**: Middleware checks for valid sessions
- **API Level**: Each endpoint validates user permissions
- **Resource Level**: Users can only access their own memorials or those they're invited to

### 2. Input Validation

```typescript
// Consistent validation across all inputs
const validateMemorialInput = (input: unknown) => {
  // Type checking, sanitization, business rule validation
};
```

### 3. Secure File Handling

- **File Type Validation**: Only allow approved MIME types
- **Size Limits**: Enforce maximum file sizes based on subscription
- **Virus Scanning**: (Future enhancement for uploaded files)
- **Direct S3 Upload**: Avoid server memory issues with large files

## Performance Patterns

### 1. Image Optimization

- **Next.js Image Component**: Automatic optimization and lazy loading
- **Multiple Sizes**: Generate thumbnails for gallery views
- **CDN Distribution**: S3 with CloudFront for global delivery

### 2. Data Fetching Strategies

- **Server-Side Rendering**: Initial data loaded on server
- **Client-Side Caching**: React Query or SWR for subsequent requests
- **Pagination**: Implement cursor-based pagination for large media collections

### 3. Code Splitting

- **Route-Based**: Automatic code splitting by Next.js routes
- **Component-Based**: Dynamic imports for heavy components
- **Library Splitting**: Separate vendor bundles for better caching

## Error Handling Patterns

### 1. Graceful Degradation

- **Progressive Enhancement**: Core functionality works without JavaScript
- **Fallback UI**: Skeleton states and error boundaries
- **Offline Support**: (Future enhancement) Service worker for basic functionality

### 2. Error Boundaries

```typescript
// Catch and handle React component errors
<ErrorBoundary fallback={<ErrorFallback />}>
  <MemorialGallery />
</ErrorBoundary>
```

### 3. API Error Consistency

```typescript
// Standardized error responses
{
  error: string,
  message: string,
  statusCode: number,
  details?: object
}
```

## Logging System Architecture ⭐ **NEW - PRODUCTION READY**

### 1. Centralized Pino Configuration

**Core Logger Setup** (`src/lib/logger.ts`):

```typescript
// Environment-specific logging configuration
const logger = pino({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  transport:
    process.env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss.l',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
  formatters: {
    level: (label) => ({ level: label }),
  },
  base: {
    env: process.env.NODE_ENV,
    service: 'memorybook',
  },
});
```

### 2. Security-First Serializers

**Data Protection Patterns**:

```typescript
// Request serializer - excludes sensitive headers
req: (req) => ({
  method: req.method,
  url: req.url,
  headers: {
    'user-agent': req.headers?.['user-agent'],
    'content-type': req.headers?.['content-type'],
    // Authorization headers intentionally excluded
  },
}),

// User serializer - redacts emails in production
user: (user) => ({
  userId: user.userId,
  email: process.env.NODE_ENV === 'production' ? '[REDACTED]' : user.email,
  name: user.name,
  role: user.role,
}),

// Memorial serializer - only safe fields
memorial: (memorial) => ({
  memorialId: memorial.memorialId,
  firstName: memorial.firstName,
  lastName: memorial.lastName,
  ownerUserId: memorial.ownerUserId,
  status: memorial.status,
  // Sensitive content intentionally excluded
}),
```

### 3. Module-Specific Logger Pattern

**Organized Logging Architecture**:

```typescript
// Create specialized loggers for different system components
export const authLogger = logger.child({ module: 'auth' });
export const memorialLogger = logger.child({ module: 'memorial' });
export const mediaLogger = logger.child({ module: 'media' });
export const dbLogger = logger.child({ module: 'database' });
export const apiLogger = logger.child({ module: 'api' });
```

### 4. Structured Logging Helpers

**Common Logging Patterns**:

```typescript
// API request/response logging
export function logApiRequest(method: string, path: string, userId?: string) {
  apiLogger.info(
    {
      action: 'api_request',
      method,
      path,
      userId,
      timestamp: Date.now(),
    },
    `${method} ${path}`
  );
}

export function logApiResponse(
  method: string,
  path: string,
  status: number,
  duration: number,
  userId?: string
) {
  apiLogger.info(
    {
      action: 'api_response',
      method,
      path,
      status,
      duration,
      userId,
    },
    `${method} ${path} - ${status} (${duration}ms)`
  );
}

// Security event logging
export function logSecurityEvent(event: string, context: Record<string, any>) {
  authLogger.warn(
    {
      action: 'security_event',
      event,
      ...context,
      timestamp: Date.now(),
    },
    `Security event: ${event}`
  );
}

// Error logging with context
export function logError(error: Error, context: Record<string, any> = {}) {
  logger.error(
    {
      action: 'error',
      err: error,
      ...context,
    },
    error.message
  );
}
```

### 5. Authentication Logging Patterns

**Security Event Tracking**:

```typescript
// User authentication events
authLogger.info(
  {
    action: 'user_signin_event',
    userId: user.id,
    provider: account?.provider,
    isNewUser: !!isNewUser,
  },
  'User signed in successfully'
);

// Security violations
logSecurityEvent('signin_blocked_missing_data', {
  hasEmail: !!user.email,
  hasName: !!user.name,
  hasProviderId: !!account?.providerAccountId,
  provider: account?.provider,
});

// User lifecycle events
authLogger.info(
  {
    action: 'user_created',
    userId,
    provider,
  },
  'New user created successfully'
);
```

### 6. Database Operation Logging

**Performance and Audit Tracking**:

```typescript
// Query performance monitoring
dbLogger.info(
  {
    action: 'memorial_query',
    operation: 'getMemorial',
    memorialId,
    duration: queryTime,
    resultFound: !!result,
  },
  `Memorial query completed in ${queryTime}ms`
);

// Operation success/failure tracking
dbLogger.info(
  {
    action: 'memorial_created',
    memorialId: memorial.memorialId,
    ownerUserId: memorial.ownerUserId,
    fieldsCount: Object.keys(memorial).length,
  },
  'Memorial created in DynamoDB'
);
```

### 7. Media Operations Logging

**File Security and Performance**:

```typescript
// Upload security validation
mediaLogger.info(
  {
    action: 's3_presigned_post_create',
    memorialId,
    userId,
    mediaType,
    filename: filename.substring(0, 50), // Truncated for security
    contentType,
    s3Key: key,
  },
  'Creating presigned POST for S3 upload'
);

// File operation monitoring
mediaLogger.info(
  {
    action: 's3_list_media_success',
    memorialId,
    itemCount: items.length,
    hasNextCursor: !!response.NextContinuationToken,
  },
  `Listed ${items.length} media items for memorial`
);
```

### 8. API Route Logging Integration

**Comprehensive Request Tracking**:

```typescript
export async function PUT(request: NextRequest, { params }: RouteParams) {
  const startTime = Date.now();

  try {
    logApiRequest('PUT', '/api/memorial/[id]/update');

    // ... business logic ...

    const duration = Date.now() - startTime;
    logApiResponse(
      'PUT',
      `/api/memorial/${memorialId}/update`,
      200,
      duration,
      userId
    );

    return NextResponse.json(response);
  } catch (error) {
    const duration = Date.now() - startTime;

    logError(error as Error, {
      endpoint: '/api/memorial/[id]/update',
      memorialId,
      action: 'memorial_update_failed',
    });

    logApiResponse('PUT', '/api/memorial/[id]/update', 500, duration);

    return NextResponse.json(errorResponse, { status: 500 });
  }
}
```

### 9. Production Log Format

**Structured JSON for Monitoring**:

```json
{
  "level": "info",
  "time": 1749522735944,
  "env": "production",
  "service": "memorybook",
  "module": "memorial",
  "action": "memorial_created",
  "memorialId": "abc-123-def",
  "userId": "user-456-ghi",
  "fieldsCount": 8,
  "msg": "Memorial created in DynamoDB"
}
```

### 10. Development Log Format

**Human-Readable for Debugging**:

```
[16:32:15.944] INFO (memorybook/memorial): Memorial created in DynamoDB
    memorialId: "abc-123-def"
    userId: "user-456-ghi"
    action: "memorial_created"
    fieldsCount: 8
```

### 11. Security Benefits

**Information Protection**:

- **Automatic Redaction**: Sensitive data like emails automatically redacted in production
- **Safe Error Messages**: Generic client responses, detailed server logging
- **Header Filtering**: Authorization headers excluded from request logs
- **Context Logging**: Operation context without exposing sensitive business data

**Audit and Compliance**:

- **Security Events**: Failed logins, authorization violations tracked and categorized
- **Operation Trails**: Complete audit trail for all database and file operations
- **Performance Monitoring**: Request timing and success/failure rates
- **Error Correlation**: Link errors to specific operations and users for debugging

## Testing Patterns

### 1. Testing Strategy

- **Unit Tests**: Individual functions and components
- **Integration Tests**: API routes and database interactions
- **E2E Tests**: Critical user flows (signup, memorial creation, media upload)

### 2. Mock Patterns

- **API Mocking**: Mock external services (Stripe, AWS) in tests
- **Database Mocking**: In-memory DynamoDB for unit tests
- **File Upload Mocking**: Simulated S3 interactions

## Deployment Patterns

### 1. Environment Configuration

- **Environment Variables**: Secure storage of API keys and configuration
- **Feature Flags**: Toggle features based on environment
- **Configuration Validation**: Ensure all required variables are present

### 2. Serverless Architecture

- **Function Per Route**: Each API route is a separate Lambda function
- **Cold Start Optimization**: Minimize bundle sizes and initialization time
- **Connection Pooling**: Reuse database connections across requests

This system architecture provides a solid foundation for scalable, secure, and maintainable memorial management platform while maintaining clean separation of concerns and following modern web development best practices.
