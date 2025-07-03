# System Patterns: MemoryBook

## Overall Architecture

### Technology Stack

- **Frontend**: Next.js 15 with React 19, TypeScript, Tailwind CSS
- **Authentication**: NextAuth.js with Google OAuth and email/password providers
- **Database**: AWS DynamoDB with multi-table design for all application data
- **File Storage**: AWS S3 for media files with presigned URL uploads
- **Payment Processing**: Stripe for subscription management
- **Deployment**: Vercel (assumed) with serverless functions
- **Additional Services**: AWS Lambda layers for extended functionality
- **UI Components**: shadcn/ui component library for consistent, professional interface ✅ **NEW**
- **Design System**: Amber/orange gradient theme with Lucide icons ✅ **NEW**

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (Next.js)                     │
├─────────────────────────────────────────────────────────────┤
│  Pages       │  Components     │  API Routes  │  Client Utils │
│  - Auth      │  - Memorial     │  - Media     │  - S3 Client  │
│  - Dashboard │  - Upload       │  - Auth      │  - DynamoDB   │
│  - Memorial  │  - Gallery      │  - Payment   │  - Validation │
│  - Search ✅ │  - UI (shadcn)✅│  - Memorial  │  - Theme✅    │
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
├── comments/           # Comments CRUD operations
│   └── [memorialId]/
│       └── [mediaId]/  # Comments for specific media
├── likes/              # Likes toggle operations
│   └── [memorialId]/
│       └── [mediaId]/
│           └── toggle/ # Toggle like status
└── payments/           # Stripe integration
```

### 3. Data Layer Pattern

- **Repository Pattern**: Abstract data access through service classes
- **Single Responsibility**: Each service handles one data type (User, Memorial, Media)
- **Error Handling**: Consistent error responses across all API routes

## UI Design System Patterns ⭐ **NEW - ESTABLISHED**

### 1. Amber/Orange Theme Architecture

#### **Color Palette**

```typescript
// Gradient backgrounds for page layouts
'bg-gradient-to-b from-amber-50 to-white';

// Primary button gradients
'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700';

// Accent colors
'text-amber-500'; // Icons and highlights
'text-amber-600'; // Interactive elements
'bg-amber-100'; // Light backgrounds
'ring-amber-500'; // Focus states

// Card gradients
'bg-gradient-to-br from-amber-100 to-orange-100'; // Placeholder backgrounds
'hover:border-amber-200'; // Hover states
```

#### **Typography Scale**

```typescript
// Page titles
'text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl';

// Section headers
'text-xl font-semibold';

// Card titles
'font-semibold text-gray-900 group-hover:text-amber-600';

// Body text
'text-lg text-muted-foreground';
'text-sm text-muted-foreground';
```

### 2. shadcn Component Integration Pattern

#### **Form Components**

```typescript
// Standard form pattern
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Implementation pattern
<Card className='border-none shadow-lg bg-white'>
  <CardHeader className='pb-4'>
    <CardTitle className='flex items-center gap-2'>
      <Icon className='h-5 w-5 text-amber-500' />
      Section Title
    </CardTitle>
  </CardHeader>
  <CardContent>
    <form className='space-y-6'>
      <div className='space-y-2'>
        <Label htmlFor='field'>Field Label</Label>
        <Input
          id='field'
          className='focus-visible:ring-amber-500'
          placeholder='Placeholder text'
        />
      </div>
      <Button
        size='lg'
        className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
      >
        <Icon className='mr-2 h-4 w-4' />
        Action Text
      </Button>
    </form>
  </CardContent>
</Card>;
```

#### **Loading States Pattern**

```typescript
// Themed loading indicators
import { Loader2 } from 'lucide-react';

// Loading spinner
<Loader2 className='h-8 w-8 animate-spin text-amber-500' />

// Loading button state
<Button disabled={isLoading}>
  {isLoading ? (
    <>
      <Loader2 className='mr-2 h-4 w-4 animate-spin' />
      Loading...
    </>
  ) : (
    <>
      <Icon className='mr-2 h-4 w-4' />
      Action Text
    </>
  )}
</Button>
```

### 3. Card Design Pattern

#### **Memorial Card Layout**

```typescript
// Professional memorial card with theming
<Link href={`/memorial/${memorialId}`} className='block group'>
  <Card className='border border-gray-200 transition-all hover:shadow-md hover:border-amber-200 group-hover:scale-[1.02]'>
    <CardContent className='p-0'>
      <div className='aspect-[3/2] relative bg-gradient-to-br from-amber-100 to-orange-100 rounded-t-lg overflow-hidden'>
        {hasImage ? (
          <>
            <Image
              src={imageUrl}
              alt={altText}
              fill
              className='object-cover transition-transform group-hover:scale-105'
              sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
            />
            <div className='absolute inset-0 bg-gradient-to-t from-black/20 to-transparent' />
          </>
        ) : (
          <div className='w-full h-full flex items-center justify-center'>
            <Heart className='h-8 w-8 text-amber-400' />
          </div>
        )}
      </div>
      <div className='p-4'>
        <h3 className='font-semibold text-gray-900 group-hover:text-amber-600 transition-colors'>
          {title}
        </h3>
        <p className='text-sm text-muted-foreground mt-1'>{subtitle}</p>
      </div>
    </CardContent>
  </Card>
</Link>
```

### 4. Empty State Pattern

#### **Professional Empty State Design**

```typescript
// Icon-based empty state with helpful messaging
<div className='text-center py-12'>
  <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100'>
    <SearchIcon className='h-6 w-6 text-amber-600' />
  </div>
  <h3 className='mt-4 text-lg font-medium text-gray-900'>No results found</h3>
  <p className='mt-2 text-muted-foreground'>
    Primary message explaining the situation
  </p>
  <p className='text-sm text-muted-foreground mt-1'>
    Helpful suggestion for next steps
  </p>
</div>
```

### 5. Responsive Grid Pattern

#### **Memorial Grid Layout**

```typescript
// Responsive grid for memorial cards
<div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
  {items.map((item) => (
    <MemorialCard key={item.id} {...item} />
  ))}
</div>
```

### 6. Page Layout Pattern

#### **Consistent Page Structure**

```typescript
// Standard page layout with gradient background
<div className='min-h-screen bg-gradient-to-b from-amber-50 to-white'>
  <div className='max-w-5xl mx-auto py-12 px-4 sm:px-6 lg:px-8'>
    <div className='text-center mb-12'>
      <h1 className='text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl mb-6'>
        Page Title
      </h1>
      <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
        Page description with respectful, clear messaging
      </p>
    </div>

    {/* Page content */}
  </div>
</div>
```

### 7. Icon Integration Pattern

#### **Lucide Icons with Theme**

```typescript
import { Search, Loader2, Heart, ChevronRight } from 'lucide-react';

// Icon usage in headers
<CardTitle className='flex items-center gap-2'>
  <Search className='h-5 w-5 text-amber-500' />
  Section Title
</CardTitle>

// Icon usage in buttons
<Button>
  <Search className='mr-2 h-4 w-4' />
  Search Action
</Button>

// Icon usage for states
<Heart className='h-8 w-8 text-amber-400' />  // Placeholder
<Loader2 className='h-8 w-8 animate-spin text-amber-500' />  // Loading
```

### 8. Error Handling Pattern

#### **Themed Error States**

```typescript
// Error message with themed styling
{
  error && (
    <div className='p-4 rounded-md bg-red-50 border border-red-200'>
      <p className='text-sm text-red-600'>{error}</p>
    </div>
  );
}
```

### 9. Mobile-First Responsive Pattern

#### **Touch-Optimized Interactions**

```typescript
// Mobile-first responsive design
'w-full md:w-auto'; // Full width on mobile, auto on desktop
'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3'; // Responsive grid
'px-4 sm:px-6 lg:px-8'; // Responsive padding
'text-4xl sm:text-5xl'; // Responsive typography
'gap-4 md:gap-6'; // Responsive spacing

// Touch-friendly interactions
'transition-all hover:shadow-md hover:border-amber-200 group-hover:scale-[1.02]';
'focus-visible:ring-amber-500'; // Keyboard focus
'disabled:opacity-50'; // Disabled states
```

### 10. Animation and Transition Pattern

#### **Smooth, Respectful Interactions**

```typescript
// Subtle, professional transitions
'transition-colors'; // Color transitions
'transition-transform'; // Transform transitions
'transition-all'; // Multiple property transitions
'group-hover:scale-105'; // Gentle scaling
'group-hover:text-amber-600'; // Color changes on hover
'animate-spin'; // Loading animations
```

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

### 5. Media Upload Pattern ⭐ **FULLY OPERATIONAL WITH ATTRIBUTION**

```typescript
// Enhanced presigned URL pattern with contributor attribution and captions
1. Client requests upload URL with metadata including contributor info
2. Server validates request and generates presigned URL with proper Fields
3. Client uploads directly to S3 using presigned URL fields
4. Client handles multiple success status codes (200, 201, 204)
5. Server stores media metadata with contributor attribution in DynamoDB
```

**Critical Implementation Details** ✅:

```typescript
// Server-side: Metadata endpoint enhanced with contributor fields
const body = await request.json();
const {
  memorialId,
  key,
  mediaType,
  contentType,
  fileSize,
  caption,
  contributorFirstName,
  contributorLastName,
} = body;

const record = await dynamo.createMediaRecord({
  memorialId,
  userId: session.user.id,
  filename: key.split('/').pop() || '',
  mediaType,
  contentType,
  fileSize,
  s3Key: key,
  caption,
  contributorFirstName,
  contributorLastName,
});

// Client-side: Enhanced upload with contributor attribution
const metadataResponse = await fetch('/api/media/metadata', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    memorialId,
    key,
    mediaType,
    contentType: file.type,
    fileSize: file.size,
    caption: caption.trim() || undefined,
    contributorFirstName: contributorFirstName.trim() || undefined,
    contributorLastName: contributorLastName.trim() || undefined,
  }),
});
```

#### **Contributor Attribution Pattern** ⭐ **NEW - IMPLEMENTED**

**Universal Contributor Collection**:

```typescript
// Consistent contributor UI pattern across all media types
<div className='mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200'>
  <Label className='text-sm font-medium text-gray-700 mb-3 block'>
    Who is sharing this memory? (Optional)
  </Label>
  <div className='grid grid-cols-2 gap-3'>
    <div>
      <Label htmlFor='contributorFirstName' className='text-xs text-gray-600'>
        First Name
      </Label>
      <Input
        id='contributorFirstName'
        placeholder='First name'
        value={contributorFirstName}
        onChange={(e) => setContributorFirstName(e.target.value)}
        className='mt-1'
      />
    </div>
    <div>
      <Label htmlFor='contributorLastName' className='text-xs text-gray-600'>
        Last Name
      </Label>
      <Input
        id='contributorLastName'
        placeholder='Last name'
        value={contributorLastName}
        onChange={(e) => setContributorLastName(e.target.value)}
        className='mt-1'
      />
    </div>
  </div>
</div>
```

**Safe Display Pattern**:

```typescript
// Smart contributor name formatting with undefined handling
const getContributorName = () => {
  const firstName = record.contributorFirstName?.trim();
  const lastName = record.contributorLastName?.trim();

  if (!firstName && !lastName) {
    return 'Anonymous';
  }

  if (firstName && lastName) {
    return `${firstName} ${lastName.slice(0, 1)}.`;
  }

  return firstName || lastName || 'Anonymous';
};
```

#### **Enhanced MediaUpload Component Pattern** ⭐ **NEW - IMPLEMENTED**

**Two-Step Upload Flow**:

```typescript
// Conditional field display with professional UI
const MediaUpload = ({ showContributorFields, showCaptionField, ...props }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [contributorFirstName, setContributorFirstName] = useState('');
  const [contributorLastName, setContributorLastName] = useState('');
  const [caption, setCaption] = useState('');

  // Step 1: File selection
  if (!selectedFile) {
    return <FileSelectionUI />;
  }

  // Step 2: Contributor/Caption form with upload confirmation
  return (
    <div className='space-y-4'>
      <FilePreview file={selectedFile} />

      {showContributorFields && <ContributorFields />}
      {showCaptionField && <CaptionField />}

      <UploadActions />
    </div>
  );
};
```

## Database Schema Design ⭐ **MULTI-TABLE ARCHITECTURE WITH SOCIAL FEATURES**

### DynamoDB Multi-Table Structure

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

#### Media Table ⭐ **ENHANCED WITH ATTRIBUTION**

```typescript
{
  // Primary Key
  memorialId: string;
  mediaId: string;

  // Attributes
  contentType: string;
  fileSize: number;
  mediaType: string;
  originalFileName: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  s3Key: string;
  status: 'public' | 'private' | 'deleted';
  uploadedAt: string;
  uploadedByUserId: string;

  // Enhanced Attribution Fields ⭐ **IMPLEMENTED**
  contributorFirstName?: string;
  contributorLastName?: string;
  caption?: string;

  // Optional metadata
  width?: number;
  height?: number;
  duration?: number;
  thumbnailKey?: string;
  processedKey?: string;
}
```

#### Comments Table ⭐ **NEW - SOCIAL FEATURES**

```typescript
{
  // Primary Key (DynamoDB)
  PK: "COMMENT#{memorialId}#{mediaId}",
  SK: "COMMENT#{commentId}",

  // Application Fields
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
  deletedAt?: string;
}
```

#### Likes Table ⭐ **NEW - SOCIAL FEATURES**

```typescript
{
  // Primary Key (DynamoDB)
  PK: "LIKE#{memorialId}#{mediaId}",
  SK: "LIKE#{userId}",

  // Application Fields
  memorialId: string;
  mediaId: string;
  userId: string; // Enforces one like per user per media

  // Attribution
  userFirstName: string;
  userLastName: string;
  userEmail: string;

  // Timestamps
  createdAt: string; // ISO timestamp

  // Status
  status: 'active' | 'removed';
  removedAt?: string;
}
```

#### SocialCounts Table ⭐ **NEW - OPTIONAL CACHING**

```typescript
{
  // Primary Key (DynamoDB)
  PK: "SOCIAL_COUNT#{memorialId}#{mediaId}",
  SK: "COUNTS",

  // Application Fields
  memorialId: string;
  mediaId: string;

  // Aggregated Counts
  likesCount: number;
  commentsCount: number;

  // Metadata
  lastUpdated: string; // ISO timestamp
  version: number; // For optimistic locking
}
```

#### Memorial Contributors (Existing)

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

### Global Secondary Indexes

#### Comments GSIs

**UserCommentsIndex**:
- PK: "USER#{userId}"
- SK: "COMMENT#{commentId}#{createdAt}"

**MemorialActivityIndex**:
- PK: "MEMORIAL#{memorialId}"
- SK: "COMMENT#{createdAt}#{commentId}"

#### Likes GSIs

**UserLikesIndex**:
- PK: "USER#{userId}"
- SK: "LIKE#{createdAt}#{memorialId}#{mediaId}"

**MemorialLikesIndex**:
- PK: "MEMORIAL#{memorialId}"
- SK: "LIKE#{createdAt}#{mediaId}#{userId}"

## Component Architecture Patterns

### 1. Social Components Pattern ⭐ **NEW - SOCIAL FEATURES**

```typescript
// Social interaction components for memory wall
<MemoryCard>
  <MemoryCard.Media />
  <MemoryCard.Content />
  <MemoryCard.SocialActions>
    <LikeButton 
      memorialId={memorialId}
      mediaId={mediaId}
      initialLiked={userHasLiked}
      initialCount={likesCount}
    />
    <CommentButton 
      onClick={openCommentsModal}
      count={commentsCount}
    />
  </MemoryCard.SocialActions>
  <MemoryCard.CommentsPreview>
    {recentComments.map(comment => (
      <Comment key={comment.commentId} comment={comment} />
    ))}
  </MemoryCard.CommentsPreview>
</MemoryCard>

// Comments modal for full interaction
<CommentsModal>
  <CommentsModal.Header />
  <CommentsModal.CommentsList />
  <CommentsModal.AddCommentForm />
</CommentsModal>
```

### 2. Compound Component Pattern

```typescript
// Memorial Gallery with flexible composition
<MemorialGallery>
  <MemorialGallery.Header />
  <MemorialGallery.Filters />
  <MemorialGallery.Grid />
  <MemorialGallery.Lightbox />
</MemorialGallery>
```

### 3. Custom Hooks Pattern

```typescript
// Reusable stateful logic
const useMemorialData = (memorialId: string) => {
  // Data fetching, caching, and state management
};

const useMediaUpload = (memorialId: string) => {
  // Upload progress, error handling, success callbacks
};

// Social features hooks ⭐ **NEW**
const useLikeToggle = (memorialId: string, mediaId: string) => {
  // Like/unlike functionality with optimistic updates
  const [isLiked, setIsLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  
  const toggleLike = async () => {
    // Optimistic update
    setIsLiked(!isLiked);
    setCount(count + (isLiked ? -1 : 1));
    
    try {
      const result = await fetch(`/api/likes/${memorialId}/${mediaId}/toggle`);
      // Update with server response
    } catch (error) {
      // Rollback optimistic update
      setIsLiked(isLiked);
      setCount(count);
    }
  };
  
  return { isLiked, count, toggleLike };
};

const useComments = (memorialId: string, mediaId: string) => {
  // Comments CRUD operations with pagination
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  
  const addComment = async (content: string) => {
    // Add comment with optimistic update
  };
  
  const editComment = async (commentId: string, newContent: string) => {
    // Edit comment with authorization check
  };
  
  const deleteComment = async (commentId: string) => {
    // Delete comment with confirmation
  };
  
  return { comments, loading, addComment, editComment, deleteComment };
};
```

### 4. Provider Pattern

```typescript
// Context for shared state
<MemorialProvider memorialId={memorialId}>
  <MemorialHeader />
  <MediaGallery />
  <Contributors />
</MemorialProvider>

// Social features context ⭐ **NEW**
<SocialProvider memorialId={memorialId} userId={userId}>
  <MemoryWall />
  <CommentsModal />
  <SocialStats />
</SocialProvider>

// Combined provider for full memorial experience
<MemorialWithSocialProvider memorialId={memorialId} userId={userId}>
  <MemorialHeader />
  <MediaGalleryWithSocial />
  <SocialInteractions />
</MemorialWithSocialProvider>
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

## Logging System Architecture ⭐ **PRODUCTION READY**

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
