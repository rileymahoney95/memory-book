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
npm run lint         # Run ESLint
```

### Testing

The project uses standard Next.js testing patterns. Check existing test files to understand the testing framework in use before writing new tests.

## Architecture Overview

### Tech Stack

- **Frontend**: Next.js 15 with React 19, TypeScript, Tailwind CSS
- **Authentication**: NextAuth.js with Google OAuth
- **Database**: DynamoDB with single-table design
- **Storage**: AWS S3 with presigned URLs
- **UI Components**: Radix UI with shadcn/ui components
- **Styling**: Tailwind CSS with custom theming
- **Logging**: Pino for structured logging

### Core Application Structure

#### Authentication Flow

- Uses NextAuth.js with Google OAuth as primary method
- Session validation pattern: `const session = await getServerSession(authOptions);`
- Always check `session?.user?.id` before authenticated operations
- User creation/retrieval handled automatically in auth callbacks

#### Database Design (DynamoDB)

- **Single Table Pattern**: Use PK/SK pattern for all entities
- **User Records**: PK="USER#${userId}", SK="PROFILE"
- **Memorial Records**: PK="MEMORIAL#${memorialId}", SK="INFO|CONTRIBUTOR|MEDIA"
- **Media Records**: Include contributor attribution fields (`contributorFirstName`, `contributorLastName`, `caption`)

#### Media Upload System

- **S3 Integration**: Fully implemented presigned URL system
- **Upload Pattern**: Client → API endpoint → Presigned URL → Direct S3 upload
- **API Endpoint**: `/api/media/upload` handles presigned URL generation
- **File Validation**: ALLOWED_MIME_TYPES enforced by mediaType
- **CORS**: Configured for direct S3 uploads

### Key API Routes

```
/api/auth/[...nextauth]/    # NextAuth configuration
/api/memorial/             # Memorial CRUD operations
/api/media/                # Media operations (upload, metadata)
/api/payment/              # Stripe integration (future)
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
// Enhanced MediaUpload component with contributor attribution
<MediaUpload
  memorialId={memorialId}
  showContributorFields={true}
  showCaptionField={true}
  onUploadComplete={handleUploadComplete}
/>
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

### Error Handling

- Use structured logging with Pino
- Return structured JSON errors with appropriate status codes
- Graceful degradation for non-critical features
- Clear error messages appropriate for grief context

### Security Best Practices

- Always validate user permissions for memorial access
- Use presigned URLs instead of direct file access
- Sanitize all user inputs, especially memorial content
- Never log sensitive information (emails, user data)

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

### Database Migration Notes

The project uses DynamoDB single-table design. When adding new entity types, follow the established PK/SK patterns and consider Global Secondary Indexes for efficient queries.

### Future Enhancement Opportunities

- Admin functionality for memorial owner (edit memorial)
- Video processing and thumbnails via AWS Lambda
- Email notifications for memorial updates
- CloudFront CDN for global media delivery
- Advanced privacy controls and family management
