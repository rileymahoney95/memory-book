# Technical Context: MemoryBook

## Technology Stack Overview

### Core Framework

- **Next.js 15.1.0**: Full-stack React framework with App Router and Server Components
- **React 19.0.0**: Latest React with enhanced concurrent features
- **TypeScript 5.7.3**: Type-safe JavaScript with latest features
- **Node.js**: Runtime environment (version managed by Vercel/deployment platform)

### Frontend Technologies

- **Tailwind CSS 3.4.1**: Utility-first CSS framework for responsive design
- **Lucide React 0.476.0**: Beautiful, consistent icon library
- **React Spinners 0.15.0**: Loading indicators and spinners
- **PostCSS 8**: CSS processing and transformations

### Authentication & Security

- **NextAuth.js 4.24.11**: Authentication framework with multiple providers
- **Google OAuth**: Primary authentication method ✅ **WORKING**
- **Email/Password**: Secondary authentication option (planned)
- **JWT**: Session management and token-based authentication
- **UUID-Based User IDs**: Secure user identification system ✅ **IMPLEMENTED**
- **Automatic User Creation**: Users created in DynamoDB on first sign-in ✅ **WORKING**
- **Type-Safe Sessions**: Extended NextAuth types with userId ✅ **IMPLEMENTED**

### Database & Storage

- **AWS DynamoDB**: NoSQL database for all application data
- **AWS S3**: Object storage for media files (photos, videos, documents)
- **AWS SDK v3**: Latest AWS SDK for JavaScript/TypeScript
  - `@aws-sdk/client-dynamodb`: 3.738.0
  - `@aws-sdk/lib-dynamodb`: 3.738.0
  - `@aws-sdk/client-s3`: 3.740.0
  - `@aws-sdk/s3-presigned-post`: 3.740.0
  - `@aws-sdk/s3-request-presigner`: 3.740.0
- **User Management System**: ✅ **IMPLEMENTED**
  - UUID-based user identification
  - Automatic user creation with createOrGetUser()
  - Email-based user lookup with getUserByEmail()

### Payment Processing

- **Stripe**: Payment processing and subscription management
  - `stripe`: 17.6.0 (Server-side SDK)
  - `@stripe/stripe-js`: 5.6.0 (Client-side SDK)

### Development Tools

- **ESLint 8.57.0**: Code linting and style enforcement
- **AWS CDK 2.177.0**: Infrastructure as Code for AWS resources
- **Constructs 10.4.2**: CDK construct library

### Utility Libraries

- **Axios 1.7.9**: HTTP client for API requests
- **UUID 11.0.5**: Unique identifier generation
- **Fluent FFmpeg 2.1.3**: Video processing and manipulation

### Logging and Monitoring

- **Pino 9.8.0**: High-performance JSON logger for production-ready structured logging ✅ **IMPLEMENTED**
- **Pino-Pretty 13.0.0**: Development-friendly pretty printer for Pino logs
- **Enterprise-Grade Logging**: Security-first structured logging with sensitive data protection ✅ **OPERATIONAL**

## Development Environment Setup

### Prerequisites

```bash
# Required software
Node.js 18+ (recommended 20+)
npm or yarn package manager
Git for version control
AWS CLI (for infrastructure management)
```

### Environment Variables

```env
# Authentication
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key
GOOGLE_CLIENT_ID=your-google-oauth-client-id
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret

# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
S3_BUCKET_NAME=memorybook-media-storage
DYNAMODB_TABLE_PREFIX=memorybook

# Stripe Configuration
STRIPE_PUBLIC_KEY=pk_test_your-public-key
STRIPE_SECRET_KEY=sk_test_your-secret-key
STRIPE_WEBHOOK_SECRET=whsec_your-webhook-secret

# Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_S3_BUCKET_URL=https://your-bucket.s3.amazonaws.com
```

### Local Development Setup

```bash
# Clone repository
git clone <repository-url>
cd memory-book

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your configuration

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## AWS Infrastructure

### DynamoDB Tables

```typescript
// Multi-table structure with separate tables for each entity type
Core Tables:
  - Users: PK=userId (user profiles and authentication data)
  - Memorials: PK=memorialId (memorial metadata and settings)
  - Media: PK=memorialId, SK=mediaId (media files with contributor attribution)
  - Sessions: PK=sessionId (NextAuth session storage)

Social Features Tables:
  - Comments: PK="COMMENT#{memorialId}#{mediaId}", SK="COMMENT#{commentId}"
  - Likes: PK="LIKE#{memorialId}#{mediaId}", SK="LIKE#{userId}"
  - SocialCounts: PK="SOCIAL_COUNT#{memorialId}#{mediaId}", SK="COUNTS" (optional caching)

Global Secondary Indexes:
  - UserEmail: PK=email (for user lookup)
  - MemorialOwner: PK=ownerId (for user's memorials)
  - MediaByUploader: PK=uploaderId (for user's uploads)
  
Social Features GSIs:
  - UserCommentsIndex: PK="USER#{userId}", SK="COMMENT#{commentId}#{createdAt}"
  - MemorialActivityIndex: PK="MEMORIAL#{memorialId}", SK="COMMENT#{createdAt}#{commentId}"
  - UserLikesIndex: PK="USER#{userId}", SK="LIKE#{createdAt}#{memorialId}#{mediaId}"
  - MemorialLikesIndex: PK="MEMORIAL#{memorialId}", SK="LIKE#{createdAt}#{mediaId}#{userId}"
```

### S3 Bucket Configuration

```typescript
// Bucket setup and permissions
Bucket: memorybook-media-storage
CORS Configuration: Enabled for web uploads
Versioning: Enabled for data protection
Lifecycle Rules: Archive old versions after 90 days
Access Control: Private with presigned URL access
```

### IAM Roles and Permissions

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:Query",
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem"
      ],
      "Resource": "arn:aws:dynamodb:*:*:table/memorybook-*"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::memorybook-media-storage/*"
    }
  ]
}
```

## API Architecture

### Route Structure

```
/api/
├── auth/
│   └── [...nextauth]/      # NextAuth.js configuration
├── users/
│   ├── profile/           # User profile management
│   └── memorials/         # User's memorial list
├── memorials/
│   ├── create/            # Create new memorial
│   ├── [id]/             # Memorial CRUD operations
│   └── [id]/contributors/ # Manage memorial contributors
├── media/
│   ├── upload/           # Generate presigned upload URLs
│   ├── [id]/             # Media metadata operations
│   └── [id]/delete/      # Delete media files
├── comments/             # Social features - Comments
│   └── [memorialId]/
│       └── [mediaId]/    # Comments for specific media item
├── likes/                # Social features - Likes
│   └── [memorialId]/
│       └── [mediaId]/
│           └── toggle/   # Toggle like status
└── payments/
    ├── checkout/         # Create Stripe checkout session
    ├── webhooks/         # Handle Stripe webhooks
    └── subscription/     # Manage subscriptions
```

### Media Upload Flow

```typescript
// Step-by-step upload process
1. Client: POST /api/media/upload
   - Validates file type and size
   - Generates presigned S3 URL
   - Returns upload URL and metadata

2. Client: Direct upload to S3
   - Uses presigned URL for secure upload
   - Uploads file directly to S3

3. Client: POST /api/media/[id]/confirm
   - Confirms successful upload
   - Stores metadata in DynamoDB
   - Returns media information
```

## File Organization

### Source Code Structure

```
src/
├── app/                    # Next.js App Router
│   ├── (auth)/            # Authentication pages
│   ├── (dashboard)/       # User dashboard
│   ├── api/               # API routes
│   ├── components/        # React components
│   ├── globals.css        # Global styles
│   └── layout.tsx         # Root layout
├── lib/                   # Utility libraries
│   ├── auth.ts           # NextAuth configuration
│   ├── dynamo/           # DynamoDB utilities
│   ├── s3/               # S3 client and utilities
│   └── utils/            # General utilities
├── constants/            # Application constants
└── external-modules/     # Third-party integrations
```

### Component Organization

```
components/
├── ui/                   # Reusable UI components
│   ├── Button.tsx
│   ├── Input.tsx
│   └── Modal.tsx
├── memorial/            # Memorial-specific components
│   ├── MemorialCard.tsx
│   ├── MemorialForm.tsx
│   └── MemorialGallery.tsx
├── media/              # Media-related components
│   ├── MediaUpload.tsx
│   ├── MediaGrid.tsx
│   └── MediaPlayer.tsx
└── layout/             # Layout components
    ├── Header.tsx
    ├── Navigation.tsx
    └── Footer.tsx
```

## Build and Deployment

### Build Configuration

```javascript
// next.config.ts
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'memorybook-media-storage.s3.amazonaws.com',
      },
    ],
  },
  experimental: {
    serverActions: true,
  },
};
```

### Deployment Strategy

- **Platform**: Vercel (recommended) for seamless Next.js deployment
- **Environment**: Separate staging and production environments
- **CI/CD**: GitHub Actions for automated testing and deployment
- **Monitoring**: Vercel Analytics and error tracking

### Performance Optimizations

```typescript
// Image optimization
- Next.js Image component with automatic optimization
- Multiple image sizes for different screen resolutions
- Lazy loading for gallery views
- CDN distribution through S3/CloudFront

// Code splitting
- Automatic route-based code splitting
- Dynamic imports for heavy components
- Separate vendor bundles for better caching

// Database optimization
- Efficient DynamoDB queries with proper indexes
- Connection pooling for serverless functions
- Caching strategies for frequently accessed data
```

## Security Considerations

### Data Protection

- **Encryption**: All data encrypted at rest and in transit
- **Access Control**: Fine-grained permissions for all resources
- **Input Validation**: Comprehensive validation on all inputs
- **CORS**: Properly configured for secure cross-origin requests

### File Security

- **Type Validation**: Only approved file types allowed
- **Size Limits**: Enforced based on subscription tier
- **Virus Scanning**: (Future enhancement) Automatic file scanning
- **Direct Upload**: Bypass server for large file uploads

### Authentication Security

- **Session Management**: Secure session storage and rotation
- **OAuth Security**: Proper implementation of OAuth 2.0 flows
- **Rate Limiting**: API rate limiting to prevent abuse
- **CSRF Protection**: Built-in protection with NextAuth.js

## Testing Configuration

### Testing Tools

- **Jest**: Unit testing framework
- **React Testing Library**: Component testing
- **Cypress**: End-to-end testing
- **AWS SDK Mocks**: Mock AWS services for testing

### Test Categories

```typescript
// Unit tests
- Individual component functionality
- Utility function validation
- API route logic

// Integration tests
- Database operations
- S3 upload/download
- Authentication flows

// E2E tests
- User signup and login
- Memorial creation flow
- Media upload process
- Payment processing
```

## Current Infrastructure Status ✅

### ✅ **Fully Operational Systems**

- **Next.js Application**: Complete framework with TypeScript and App Router
- **NextAuth.js Authentication**: Google OAuth with user creation and session management
- **User Management System**: UUID-based user identification with automatic DynamoDB creation
- **S3 Media Upload**: Presigned URL system working perfectly with direct client uploads ✅
- **DynamoDB Integration**: User creation, memorial storage, and all CRUD operations working ✅
- **Multi-Table Database Design**: Separate tables for users, memorials, media, and social features ✅
- **Social Features Schema**: Complete database schema for comments, likes, and social counts ✅
- **API Authorization**: Consistent UUID-based permissions across all endpoints
- **Type Safety**: Complete TypeScript coverage throughout the application

### 🚧 **Systems Ready for UI Integration**

- **Memorial Creation**: Backend APIs ready for front-end memorial creation wizard
- **Media Gallery**: Upload system working, needs display and management interface
- **User Dashboard**: Authentication complete, needs memorial management UI
- **Memorial Display**: Data layer ready, needs public-facing memorial pages

### 📋 **Next Development Phase**

**Focus**: Social Features Implementation - Database Clients and API Development

Database schema design is complete. The next phase focuses on:

1. **Database Client Implementation**: DynamoCommentsClient and DynamoLikesClient with full CRUD operations
2. **API Endpoint Development**: REST APIs for comments and likes with proper authorization
3. **UI Component Development**: LikeButton, CommentsSection, CommentsModal with amber theme integration
4. **Memory Wall Integration**: Add social functionality to existing memory cards with optimistic updates

**Secondary Focus**: User Interface Expansion

5. **Memorial Creation Wizard**: Multi-step form integrating photo uploads
6. **Media Gallery Interface**: Professional display of uploaded content with social features
7. **User Dashboard**: Memorial management and account settings
8. **Memorial Display Pages**: Beautiful public-facing memorial presentations

### **S3 Upload System - Fully Resolved** ✅

**Previous Issue**: Media uploads failing with 403 errors
**Resolution**:

- Added explicit `Fields: { 'Content-Type': contentType }` to presigned POST generation
- Fixed FormData construction in client components
- Updated status code validation to accept 200, 201, and 204 responses
- Enhanced error logging for future debugging

**Current Status**: ✅ All media uploads working perfectly

This technical foundation provides a robust, scalable, and secure platform for digital memorial management while leveraging modern web development best practices and cloud-native architecture.
