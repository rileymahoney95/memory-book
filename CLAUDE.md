# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

MemoryBook is a Next.js 15-based digital memorial platform that allows families to create, manage, and share multimedia memorials for their loved ones. This is a grief-sensitive application requiring respectful UI/UX design.

## Key Development Commands

### Essential Commands

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
```

#### Authenticate with the AWS OU for this app
```bash
export AWS_PROFILE=memorybook
```

There is not yet a lint command. Test code by running a build.

### Testing

The project uses standard Next.js testing patterns. Check existing test files to understand the testing framework in use before writing new tests.

## Architecture Overview

### Tech Stack

- **Frontend**: Next.js 15 with React 19, TypeScript, Tailwind CSS
- **Authentication**: NextAuth.js with Google OAuth and email/password credentials
- **Validation**: Zod for API request/response validation
- **Database**: DynamoDB with multi-table design
- **Storage**: AWS S3 with presigned URLs
- **UI Components**: Radix UI with shadcn/ui components
- **Styling**: Tailwind CSS with custom theming
- **Logging**: Pino for structured logging

### Core Application Structure

#### Authentication Flow

- **Providers**: NextAuth.js with Google OAuth and email/password credentials
- **Email Authentication**: Full registration with email verification, account lockout protection
- **Session validation pattern**: `const session = await getServerSession(authOptions);`
- **Security**: Always check `session?.user?.id` before authenticated operations
- **User creation/retrieval**: Handled automatically in auth callbacks
- **Rate limiting**: All auth endpoints protected with 5 req/min limits

#### Database Design (DynamoDB)

- **Multi-Table Design**: Separate tables for different entity types
- **Core Tables**:
  - **Users**: PK="userId", user profile and authentication data
  - **Memorials**: PK="memorialId", memorial metadata and settings
  - **Media**: PK="memorialId", SK="mediaId", media files with contributor attribution
- **Social Features Tables**:
  - **Comments**: PK="COMMENT#{memorialId}#{mediaId}", SK="COMMENT#{commentId}"
  - **Likes**: PK="LIKE#{memorialId}#{mediaId}", SK="LIKE#{userId}"
- **Key Patterns**: Each table uses composite keys optimized for its access patterns
- **GSIs**: Global Secondary Indexes for alternative query patterns (user activity, memorial activity)

#### Media Upload System

- **File Uploads**: Fully implemented presigned URL system for binary files (images, videos, audio)
- **Upload Pattern**: Client → API endpoint → Presigned URL → Direct S3 upload
- **API Endpoint**: `/api/media/upload` handles presigned URL generation for files
- **Text Memories**: DynamoDB-primary storage for text content (no S3 upload required)
- **Text Upload API**: `/api/media/text-upload` handles direct DynamoDB storage
- **File Validation**: ALLOWED_MIME_TYPES enforced by mediaType
- **CORS**: Configured for direct S3 uploads

#### Text Memory Architecture (DynamoDB-Primary)

- **Storage**: Text content stored directly in DynamoDB `textContent` field
- **Character Limit**: 50,000 characters maximum per text memory
- **API Endpoints**:
  - `POST /api/media/text-upload` - Create new text memories
  - `GET /api/media/[memorialId]/[uuid]/content` - Retrieve text content
  - `PUT /api/media/[memorialId]/[uuid]` - Update text content
- **Frontend Components**:
  - `TextMemoryUpload` - Component for creating text memories
  - `useTextContentFromDB` - Hook for reading text content from DynamoDB
  - `TextMemoryPreview` - Display component with word/character counts
- **Validation**: Real-time character counting and length validation
- **Benefits**: Immediate edit consistency, faster loading, simplified architecture

#### API Validation with Zod

**ALWAYS use Zod for API route validation** to maintain consistency across the codebase. Manual validation is deprecated.

**Existing Validation Schemas:**
- **Media APIs**: `/src/lib/validation/media-schemas.ts` (comprehensive media validation)
- **Auth APIs**: `/src/lib/validation/auth-schemas.ts` (authentication, registration, verification)
- **Memorial APIs**: `/src/lib/validation/memorial-schemas.ts` (memorial CRUD operations)
- **Social APIs**: `/src/lib/validation/social-schemas.ts` (comments, likes, interactions)

**Standard Validation Pattern:**
```typescript
// 1. Import schema and parser utility
import { mediaUpdateSchema, parseAuthRequest } from '@/lib/validation/media-schemas';

// 2. Parse and validate request body
const parseResult = await parseAuthRequest(request, mediaUpdateSchema);

if (!parseResult.success) {
  return NextResponse.json(parseResult.error, { status: 400 });
}

const { caption, textContent } = parseResult.data;
```

**Schema Creation Guidelines:**
- **Transformations**: Use `.transform()` for sanitization (emails, names, text content)
- **Refinements**: Use `.refine()` for complex validation (password confirmation, disposable emails)
- **Strict Mode**: Always use `.strict()` to reject unknown fields
- **Error Messages**: Provide grief-sensitive, user-friendly error messages
- **Type Safety**: Export TypeScript types from schemas using `z.infer<typeof schema>`

**Security Integration:**
- **Built-in Sanitization**: Schemas automatically sanitize inputs using `/src/lib/security/sanitization`
- **Rate Limiting**: All validated endpoints use existing rate limiting middleware
- **Logging**: Validation failures are logged for security monitoring
- **Error Handling**: Structured error responses compatible with frontend error handling

#### Email Service (AWS SES)

- **Service**: AWS Simple Email Service (SES) for transactional emails
- **Primary Use**: Support request system with dual email flow
- **Email Flow**:
  - User submits support request → Confirmation email to user + Forward email to support team
  - Generates unique ticket IDs for tracking
- **Templates**: React-based HTML email templates with MemoryBook branding
- **Location**: `/src/lib/email/` (service, templates, types)
- **API Endpoint**: `POST /api/support/send-email` handles support form submissions
- **Environment Requirements**: AWS SES region, from/support emails, AWS credentials
- **Production Notes**: Requires SES production access for sending to unverified email addresses
- **Limitations**: File attachments mentioned in emails but not actually attached (SES SendEmailCommand limitation)

#### Supporting Lambdas
- **Video Processor**: Uses ffmpeg to generate video thumbnails. Triggered by S3 object creation /src/external-modules/lambdas/video-processor/

### Key API Routes

```
/api/auth/[...nextauth]/              # NextAuth configuration
/api/auth/register                   # Email/password registration with verification
/api/auth/verify-email               # Email verification with secure tokens
/api/auth/resend-verification        # Resend verification with cooldown protection
/api/memorial/                       # Memorial CRUD operations
/api/media/upload                    # File upload (presigned URLs)
/api/media/text-upload               # Text memory creation (DynamoDB)
/api/media/[memorialId]/[uuid]/content # Text content retrieval (DynamoDB)
/api/media/[memorialId]/[uuid]       # Media update operations
/api/comments/                       # Comments CRUD operations
/api/likes/                          # Likes toggle and count operations
/api/support/send-email              # Support request email system
/api/payment/                        # Stripe integration (future)
```

### UI Component Guidelines

#### shadcn/ui Components (Preferred)

- **Use shadcn components where possible** for consistent styling and accessibility
- Configuration: `components.json` (component library settings)
- Components location: `/src/components/ui/` (pre-installed: Button, Input, Label, Card, etc.)
- Installation: `npx shadcn@latest add <component-name>` for new components
- Customization: Components are copied locally and can be modified as needed

#### Component Patterns

#### Media Upload with Attribution

```typescript
// Enhanced MediaUpload component with contributor attribution (for files)
<MediaUpload
  memorialId={memorialId}
  showContributorFields={true}
  showCaptionField={true}
  onUploadComplete={handleUploadComplete}
/>

// Text Memory Upload component (DynamoDB-primary)
<TextMemoryUpload
  memorialId={memorialId}
  onUploadComplete={handleTextMemoryComplete}
  buttonText="Add Story"
  buttonVariant="outline"
/>
```

#### Text Memory Content Display Pattern

```typescript
// Use DynamoDB-primary hook for text content
const { content, loading, error, wordCount, characterCount, permissions } =
  useTextContentFromDB(memorialId, uuid, { enabled: mediaType === 'text' });

// Display with enhanced metadata
{
  content && (
    <div>
      <div className='whitespace-pre-wrap'>{content}</div>
      <div className='text-sm text-gray-500 mt-2'>
        {wordCount} words • {characterCount} characters
      </div>
    </div>
  );
}
```

#### Safe Contributor Display Pattern (CRITICAL)

```typescript
// ALWAYS use this pattern for displaying contributor names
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

## Page Reference Guide

When working with this project, the following common page references map to these specific files:

- **memorial page** → `src/app/(pages)/memorial/[id]/page.tsx`
- **memory wall page** → `src/app/(pages)/memorial/[id]/memories/page.tsx` and `src/app/(pages)/memorial/[id]/memories/themed-page.tsx`
- **share page** → `src/app/(pages)/memorial/[id]/memories/share/page.tsx`
- **create memorial form** → `src/app/(pages)/onboarding/create-memorial/page.tsx` and `src/app/(pages)/onboarding/create-memorial/create-memorial-form.tsx`
- **search page** → `src/app/(pages)/memorials/page.tsx`

## Development Guidelines

### Code Organization

- Keep memorial-specific logic in `/src/app/(pages)/memorial/` components
- Media handling in `/src/components/media-*` components
- Reusable UI components in `/src/components/ui/` folder
- Server utilities in `/src/lib/` folder
- **Validation schemas** in `/src/lib/validation/` folder - organized by feature domain

### Error Handling

- Use structured logging with Pino
- Return structured JSON errors with appropriate status codes
- Graceful degradation for non-critical features
- Clear error messages appropriate for grief context

### API Development Best Practices

- **ALWAYS use Zod validation** for all API routes - manual validation is deprecated
- Follow existing validation patterns in `/src/lib/validation/` schemas
- Use `parseAuthRequest()` utility for consistent request parsing and error handling
- Include automatic sanitization through Zod transforms
- Export TypeScript types from schemas for type safety

### Security Best Practices

- Always validate user permissions for memorial access
- Use presigned URLs instead of direct file access
- **Use Zod schemas with built-in sanitization** - never trust raw user input
- Never log sensitive information (emails, user data)
- Apply rate limiting to all new API endpoints

## Environment Variables

### Required for Development

```
NEXTAUTH_SECRET=          # At least 32 characters
NEXTAUTH_URL=             # Application URL
GOOGLE_CLIENT_ID=         # Google OAuth client ID
GOOGLE_CLIENT_SECRET=     # Google OAuth client secret
AWS_REGION=               # AWS region
AWS_ACCESS_KEY_ID=        # AWS credentials
AWS_SECRET_ACCESS_KEY=    # AWS credentials
S3_BUCKET_NAME=           # S3 bucket for media storage
```

### Email Service (Optional)

```
AWS_SES_REGION=           # AWS SES region (defaults to us-east-1)
AWS_SES_FROM_EMAIL=       # Verified sender email address
AWS_SES_FROM_NAME=        # Sender display name
SUPPORT_EMAIL=            # Support team email address
```

### Optional

```
DYNAMODB_LOCAL_ENDPOINT=  # For local DynamoDB development
NODE_ENV=                 # Environment (development/production)
```

## Important Context

### User Experience Principles

- **Grief Sensitivity**: This app serves families in mourning - prioritize simplicity and respect
- **Mobile-First**: Families often use phones to capture and share memories
- **Performance**: Large media files are core to the product - implement progressive loading

### Media Attribution System

- **Two-Step Upload Flow**: File selection → Contributor/caption form → Upload confirmation
- **Cross-Media Support**: Text, Photos, Videos, and Audio all support contributor attribution
- **Backward Compatibility**: All existing uploads continue working without attribution
- **Professional Design**: Consistent "Who is sharing this memory?" UI pattern

### Critical Implementation Notes

- **DO NOT** bypass the existing S3 upload system - it's working correctly
- **DO NOT** store large files in server memory - use presigned URLs
- **DO NOT** use casual language - maintain respectful memorial context
- **ALWAYS** validate file types and sizes before upload
- **ALWAYS** provide clear feedback for user actions

### Database Architecture Notes

The project uses DynamoDB multi-table design with separate tables for each entity type. When adding new entity types:

- Create dedicated tables with optimized partition/sort key patterns
- Use Global Secondary Indexes for alternative access patterns
- Follow composite key patterns for efficient queries
- Consider GSIs for user activity and cross-memorial queries

### Social Features Implementation

- **Comments System**: Full CRUD operations with edit history and soft deletes
- **Likes System**: Toggle functionality with duplicate prevention per user
- **Social Counts**: Optional caching table for high-traffic scenarios
- **Attribution**: Full contributor tracking for all social interactions
- **Privacy**: Respects memorial privacy settings and user permissions

### Future Enhancement Opportunities

- Admin functionality for memorial owner (edit memorial)
- Video processing and thumbnails via AWS Lambda
- Email notifications for memorial updates
- CloudFront CDN for global media delivery
- Advanced privacy controls and family management
