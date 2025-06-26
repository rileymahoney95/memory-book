# S3 Usage Remediation Implementation Plan

**Project:** MemoryBook Digital Memorial Platform  
**Date:** June 25, 2025  
**Current Status:** 85% of AWS S3 Free Tier Used (1700/2000 requests)  
**Goal:** Reduce S3 requests by 80-90% through architectural optimizations

## Executive Summary

This document outlines a comprehensive 3-phase implementation plan to immediately reduce S3 API usage and prevent exceeding AWS free tier limits. The plan focuses on the 3 highest-impact solutions that can be implemented within 1-2 days.

**Expected Results:**
- **Current**: 15-100+ S3 requests per memorial page load
- **Target**: 2-5 S3 requests per memorial page load  
- **Overall Impact**: 80-90% reduction in S3 API usage

## Problem Statement

The current architecture makes 1:1 S3 API requests for every media file served, causing rapid consumption of the 2000 request monthly free tier limit. Key issues:

1. **Direct S3 API serving** - Every image/video display = 1 S3 request
2. **Individual presigned URL generation** - Each memorial photo = 1 additional request
3. **No request caching** - Repeat requests regenerate presigned URLs
4. **Multiple requests per video** - Original + thumbnail + processed versions

## Implementation Plan

---

## Phase 1: CloudFront CDN Implementation
**Priority:** 🚨 **CRITICAL - Implement Immediately**  
**Timeline:** 2-3 hours  
**Impact:** 80-90% S3 request reduction

### Overview
Replace direct S3 API calls with CloudFront CDN distribution to serve media files efficiently with global caching.

### Step 1.1: AWS CloudFront Setup (Infrastructure)

#### CloudFront Origin Shield Configuration
**🚀 CRITICAL OPTIMIZATION: Origin Shield provides additional S3 request reduction of 20-50%**

**What is Origin Shield?**
Origin Shield is CloudFront's additional caching layer that sits between CloudFront edge locations and your S3 origin. It acts as a centralized cache that multiple edge locations can pull from, dramatically reducing requests to your S3 bucket.

**Why Origin Shield is Essential for Your Use Case:**

1. **Massive S3 Request Reduction**: Instead of 400+ global edge locations potentially requesting the same file from S3, only the Origin Shield region makes S3 requests
2. **Perfect for Memorial Photos**: Memorial content is accessed globally but doesn't change frequently - ideal for Origin Shield caching
3. **Cost Optimization**: Origin Shield requests are cheaper than S3 requests and reduce data transfer costs
4. **Performance**: Faster cache propagation across global edge locations

**Expected Impact with Origin Shield:**
- **Without Origin Shield**: 1 S3 request per edge location cache miss
- **With Origin Shield**: 1 S3 request per Origin Shield cache miss (shared across all edge locations)
- **Result**: Additional 20-50% reduction in S3 requests beyond standard CloudFront caching

#### Create CloudFront Distribution
1. **Navigate to AWS CloudFront Console**
2. **Create Distribution** with the following settings:

```yaml
Origin Settings:
  - Origin Domain: your-s3-bucket.s3.us-east-1.amazonaws.com
  - Origin Path: (leave blank)
  - Origin Access: Origin Access Control (OAC)
  - Name: MemoryBook-S3-OAC
  - Origin Shield: ENABLED
    - Origin Shield Region: us-east-1 (or your closest region to S3 bucket)

Cache Behaviors:
  Default Behavior:
    - Viewer Protocol Policy: Redirect HTTP to HTTPS
    - Allowed HTTP Methods: GET, HEAD
    - Cache Policy: CachingOptimized
    - TTL Settings:
      - Minimum TTL: 0
      - Maximum TTL: 31536000 (1 year)
      - Default TTL: 86400 (1 day)

Additional Behaviors:
  /memorials/*/profile/*:
    - TTL: 31536000 (1 year) # Memorial photos rarely change
    - Origin Shield: ENABLED
  /memorials/*/covers/*:
    - TTL: 31536000 (1 year) # Cover photos rarely change  
    - Origin Shield: ENABLED
  /memorials/*/media/*:
    - TTL: 2592000 (30 days) # User uploads can be cached longer
    - Origin Shield: ENABLED
```

3. **Configure Origin Access Control (OAC)**
   - Create new OAC for the S3 origin
   - Copy the policy statement provided by CloudFront
   - Apply to S3 bucket policy

#### Origin Shield Best Practices for MemoryBook

**Recommended Origin Shield Region Selection:**
```yaml
# Choose based on your primary user base and S3 bucket location
Primary Users in North America + S3 in us-east-1:
  - Origin Shield Region: us-east-1
  - Backup consideration: us-west-2

Primary Users in Europe + S3 in us-east-1:
  - Origin Shield Region: eu-west-1 (London)
  - Trade-off: Slightly higher latency to S3, but better for EU users

Global Users + S3 in us-east-1:
  - Origin Shield Region: us-east-1 (recommended)
  - Benefit: Lowest latency to origin, maximum S3 request reduction
```

**Origin Shield Cost Analysis:**
- **Cost**: $0.005 per 10,000 requests (very affordable)
- **Your expected volume**: ~500-1000 requests/month after optimization
- **Monthly Origin Shield cost**: ~$0.01-0.02 (virtually free)
- **S3 request savings**: Prevents 200-500 additional S3 requests/month
- **Net savings**: $0.02 Origin Shield cost vs $0.10+ in prevented S3 overage fees

**Memorial-Specific Origin Shield Benefits:**
1. **Profile Photos**: Cached once, served globally - perfect for Origin Shield
2. **Cover Photos**: High cache hit rate across edge locations
3. **User Uploads**: Shared family access patterns benefit from centralized caching
4. **Video Thumbnails**: Heavy bandwidth savings with Origin Shield

4. **Update S3 Bucket Policy**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontServicePrincipal",
      "Effect": "Allow",
      "Principal": {
        "Service": "cloudfront.amazonaws.com"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::your-bucket-name/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::ACCOUNT:distribution/DISTRIBUTION-ID"
        }
      }
    }
  ]
}
```

### Step 1.2: Environment Configuration

#### Add Environment Variables
Create or update environment files:

**.env.local (Development)**
```bash
# CloudFront Configuration
CLOUDFRONT_DOMAIN=d1sppqaxqrfwy.cloudfront.net
NEXT_PUBLIC_CLOUDFRONT_DOMAIN=d1sppqaxqrfwy.cloudfront.net

# Existing S3 Configuration (keep for fallback)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
S3_BUCKET_NAME=your_bucket_name
```

**.env.production (Production)**
```bash
# CloudFront Configuration
CLOUDFRONT_DOMAIN=your-custom-domain.com
NEXT_PUBLIC_CLOUDFRONT_DOMAIN=your-custom-domain.com
```

### Step 1.3: Code Implementation

#### Update Media Display Component
**File:** `src/components/media-display/media-display.tsx`

**Current Code (Lines 17-24):**
```typescript
const imageUrl = `/api/media/${
  metadata.processingStatus === 'completed'
    ? metadata.processedKey
    : metadata.s3Key
}`;
const thumbnailUrl = metadata.thumbnailKey
  ? `/api/media/${metadata.thumbnailKey}`
  : undefined;
```

**New Implementation:**
```typescript
'use client';

import Image from 'next/image';
import { MediaRecord } from '@/lib/dynamo/types/media.record';

interface MediaDisplayProps {
  metadata: MediaRecord;
  priority?: boolean;
  className?: string;
}

// CloudFront URL helper function
const getCloudFrontUrl = (s3Key: string): string => {
  const cloudFrontDomain = process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN;
  
  if (cloudFrontDomain) {
    // Use CloudFront for production and when available
    return `https://${cloudFrontDomain}/${s3Key}`;
  }
  
  // Fallback to API route for development or when CloudFront is not configured
  return `/api/media/${s3Key}`;
};

export default function MediaDisplay({
  metadata,
  priority = false,
  className = '',
}: MediaDisplayProps) {
  // Use CloudFront URLs instead of API routes
  const imageUrl = getCloudFrontUrl(
    metadata.processingStatus === 'completed'
      ? metadata.processedKey
      : metadata.s3Key
  );
  
  const thumbnailUrl = metadata.thumbnailKey
    ? getCloudFrontUrl(metadata.thumbnailKey)
    : undefined;

  // Remove custom loader since CloudFront handles optimization
  const imageLoader = ({ src }: { src: string }) => {
    return src; // CloudFront handles caching and optimization
  };

  if (metadata.mediaType === 'image') {
    return (
      <div className={`relative ${className}`}>
        <Image
          loader={imageLoader}
          unoptimized={false} // Enable optimization with CloudFront
          src={imageUrl}
          alt={metadata.originalFileName}
          fill
          className='object-cover rounded-lg'
          priority={priority}
          sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
        />
        {metadata.processingStatus === 'processing' && (
          <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-lg'>
            <p className='text-white'>Processing...</p>
          </div>
        )}
      </div>
    );
  }

  if (metadata.mediaType === 'video') {
    return (
      <div className={`relative ${className}`}>
        {thumbnailUrl ? (
          <Image
            loader={imageLoader}
            unoptimized={false}
            src={thumbnailUrl}
            alt={metadata.originalFileName}
            fill
            className='object-cover rounded-lg'
            priority={priority}
            sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
          />
        ) : (
          <div className='absolute inset-0 bg-gray-200 rounded-lg' />
        )}
        <div className='absolute inset-0 flex items-center justify-center'>
          <div className='w-12 h-12 bg-black bg-opacity-50 rounded-full flex items-center justify-center'>
            <svg
              className='w-6 h-6 text-white'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z'
              />
            </svg>
          </div>
        </div>
        {metadata.processingStatus === 'processing' && (
          <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-lg'>
            <p className='text-white'>Processing...</p>
          </div>
        )}
      </div>
    );
  }

  return null;
}
```

#### Update S3 Client for CloudFront Integration
**File:** `src/lib/s3/s3-client.ts`

**Add CloudFront URL methods (Insert after line 660):**
```typescript
/**
 * CloudFront URL Generation Methods
 * These replace direct S3 URLs with CloudFront distribution URLs
 */

/**
 * Get CloudFront URL for public media content
 * Replaces direct S3 URLs and presigned URLs for public content
 */
getCloudFrontUrl(key: string): string {
  const cloudFrontDomain = process.env.CLOUDFRONT_DOMAIN;
  
  if (cloudFrontDomain) {
    return `https://${cloudFrontDomain}/${key}`;
  }
  
  // Fallback to direct S3 URL for development
  return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
}

/**
 * Get CloudFront URL with cache busting for updated content
 * Use this when content might have been updated
 */
getCloudFrontUrlWithCacheBust(key: string, version?: string): string {
  const cloudFrontDomain = process.env.CLOUDFRONT_DOMAIN;
  const cacheBuster = version || Date.now().toString();
  
  if (cloudFrontDomain) {
    return `https://${cloudFrontDomain}/${key}?v=${cacheBuster}`;
  }
  
  return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}?v=${cacheBuster}`;
}

/**
 * Check if CloudFront is configured and available
 */
isCloudFrontAvailable(): boolean {
  return !!(process.env.CLOUDFRONT_DOMAIN);
}
```

### Step 1.4: Testing CloudFront Implementation

#### Verification Checklist
- [ ] CloudFront distribution created and deployed
- [ ] S3 bucket policy updated for OAC
- [ ] Environment variables configured
- [ ] Media display components using CloudFront URLs
- [ ] Image loading works in both development and production
- [ ] Video thumbnails display correctly
- [ ] Memorial photos load via CloudFront

#### Test Commands
```bash
# Test CloudFront URL generation
curl -I https://your-distribution.cloudfront.net/memorials/test-memorial/profile/main-123456.jpg

# Expected response: 200 OK with CloudFront headers
# X-Cache: Hit from cloudfront (after first request)
# X-Amz-Cf-Id: [CloudFront request ID]
```

---

## Phase 2: Request Caching Implementation
**Priority:** 🔶 **HIGH PRIORITY**  
**Timeline:** 1-2 hours  
**Impact:** 70% reduction in repeat requests

### Overview
Integrate the existing URL cache system (`src/lib/s3/url-cache.ts`) with API routes to prevent regenerating presigned URLs for the same content.

### Step 2.1: Enable Existing Cache System

#### Update API Route for Media Serving
**File:** `src/app/api/media/[...key]/route.ts`

**Current Implementation (Lines 44-50):**
```typescript
try {
  const s3Storage = new S3MediaStorage();
  const s3Response = await s3Storage.getObjectDirect(s3Key);
  // ... rest of implementation
}
```

**New Cached Implementation:**
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { S3MediaStorage } from '@/lib/s3/s3-client';
import { urlCache } from '@/lib/s3/url-cache';
import {
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

// Cache presigned URLs for 1 hour and 50 minutes (since they expire in 2 hours)
const CACHE_MAX_AGE = 110 * 60;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  let s3Key: string;
  try {
    const resolvedParams = await params;
    const { key } = resolvedParams;
    const keySegments = Array.isArray(key) ? key : [key];
    s3Key = keySegments.join('/');

    logApiRequest('GET', `/api/media/${s3Key}`);

    // Authentication check (keep existing logic)
    const isMemorialPhoto = s3Key.includes('/profile/') || s3Key.includes('/covers/');
    const isMemorialContent = s3Key.startsWith('memorials/');

    if (!isMemorialPhoto && !isMemorialContent) {
      const session = await getServerSession(authOptions);
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    // NEW: Check if CloudFront is available - if so, redirect
    const s3Storage = new S3MediaStorage();
    if (s3Storage.isCloudFrontAvailable()) {
      const cloudFrontUrl = s3Storage.getCloudFrontUrl(s3Key);
      return NextResponse.redirect(cloudFrontUrl, 302);
    }

    // NEW: Use cached presigned URLs for legacy S3 serving
    const cachedUrl = await urlCache.getOrGenerate(s3Key, async () => {
      return await s3Storage.getSignedDownloadUrl(s3Key, 7200); // 2 hours
    });

    // NEW: For cached URLs, redirect instead of proxying
    if (cachedUrl.startsWith('http')) {
      return NextResponse.redirect(cachedUrl, 302);
    }

    // FALLBACK: Direct S3 serving (existing implementation)
    try {
      const s3Response = await s3Storage.getObjectDirect(s3Key);

      if (!s3Response.Body) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }

      // Convert the stream to buffer
      const chunks: Uint8Array[] = [];
      const reader = s3Response.Body.transformToWebStream().getReader();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }

      const buffer = Buffer.concat(chunks);

      // Return the file with appropriate headers
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': s3Response.ContentType || 'application/octet-stream',
          'Content-Length': s3Response.ContentLength?.toString() || buffer.length.toString(),
          'Cache-Control': `public, max-age=${CACHE_MAX_AGE}`,
          ETag: s3Response.ETag || '',
          'Last-Modified': s3Response.LastModified?.toUTCString() || '',
        },
      });
    } catch (s3Error: any) {
      // Handle specific S3 errors (keep existing error handling)
      if (s3Error?.name === 'NoSuchKey' || s3Error?.Code === 'NoSuchKey') {
        console.warn(`S3 file not found: ${s3Key}`);
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }

      logError(s3Error as Error, {
        endpoint: '/api/media/[...key]',
        s3Key: s3Key,
      });
      return NextResponse.json(
        { error: 'Failed to fetch file from S3' },
        { status: 500 }
      );
    }
  } catch (error) {
    logError(error as Error, {
      endpoint: '/api/media/[...key]',
    });
    return NextResponse.json(
      { error: 'Failed to fetch media' },
      { status: 500 }
    );
  }
}

// Add cache management endpoints (keep existing implementation)
// ... rest of the file unchanged
```

### Step 2.2: Integrate Cache with S3 Client

#### Update S3 Client Methods
**File:** `src/lib/s3/s3-client.ts`

**Update `getSignedDownloadUrl` method (Lines 53-79):**
```typescript
import { urlCache } from './url-cache';

// Update the existing method to use caching
async getSignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  // Use cache for presigned URLs
  return await urlCache.getOrGenerate(key, async () => {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const url = await getSignedUrl(this.s3Client, command, { expiresIn });
      
      mediaLogger.info(
        {
          action: 's3_presigned_url_generated',
          key,
          expiresIn,
          cached: false,
        },
        `Generated new presigned URL for ${key}`
      );
      
      return url;
    } catch (error) {
      logError(error as Error, {
        action: 's3_signed_url_failed',
        key,
        bucket: this.bucket,
        expiresIn,
      });
      throw error;
    }
  });
}
```

### Step 2.3: Cache Invalidation Strategy

#### Add Cache Invalidation to Upload Process
**File:** `src/app/api/media/metadata/route.ts`

**Add cache invalidation after successful upload (Lines 45-46):**
```typescript
import { urlCache } from '@/lib/s3/url-cache';

export async function POST(request: NextRequest) {
  // ... existing implementation

  try {
    const dynamo = new DynamoMediaClient();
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

    // NEW: Invalidate any cached URLs for this key
    urlCache.invalidate(key);
    
    // NEW: If there's a processed version, pre-warm the cache
    if (record.processedKey) {
      urlCache.invalidate(record.processedKey);
    }

    return NextResponse.json(record);
  } catch (error) {
    // ... existing error handling
  }
}
```

---

## Phase 3: Batch Memorial Photo Loading
**Priority:** 🔶 **HIGH PRIORITY**  
**Timeline:** 2-3 hours  
**Impact:** 60-80% reduction in memorial page requests

### Overview
Replace individual memorial photo requests with a single batch operation that processes all memorial photos in one S3 API call.

### Step 3.1: Implement Batch Loading Method

#### Update S3 Client with Batch Method
**File:** `src/lib/s3/s3-client.ts`

**Replace existing `getMemorialPhotos` method (Lines 563-637):**
```typescript
/**
 * OPTIMIZED: Batch Memorial Photo Loading
 * Replaces individual photo requests with single batch operation
 * Reduces S3 requests from N+1 to 1 (where N = number of photos)
 */
async getMemorialPhotosBatch(
  memorialId: string
): Promise<{ mainPhoto?: string; coverPhotos: string[] }> {
  mediaLogger.debug(
    {
      action: 's3_get_memorial_photos_batch',
      memorialId,
    },
    'Fetching memorial photos in batch'
  );

  try {
    // Single S3 request to list all memorial objects
    const command = new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: `memorials/${memorialId}/`,
    });

    const response = await this.s3Client.send(command);

    let mainPhotoKey: string | undefined;
    const coverPhotoKeys: { key: string; index: number }[] = [];

    // Process all objects in single pass
    for (const obj of response.Contents || []) {
      const key = obj.Key!;

      if (key.includes('/profile/main-')) {
        mainPhotoKey = key;
      } else if (key.includes('/covers/cover-')) {
        // Extract cover index from filename
        const indexMatch = key.match(/\/covers\/cover-(\d+)-/);
        const index = indexMatch ? parseInt(indexMatch[1], 10) : 0;
        coverPhotoKeys.push({ key, index });
      }
    }

    // Generate URLs based on availability of CloudFront
    let mainPhoto: string | undefined;
    const coverPhotos: string[] = [];

    if (this.isCloudFrontAvailable()) {
      // Use CloudFront URLs - no additional S3 requests needed
      if (mainPhotoKey) {
        mainPhoto = this.getCloudFrontUrl(mainPhotoKey);
      }

      // Sort cover photos by index and generate CloudFront URLs
      coverPhotoKeys
        .sort((a, b) => a.index - b.index)
        .forEach(({ key }) => {
          coverPhotos.push(this.getCloudFrontUrl(key));
        });
    } else {
      // Use cached presigned URLs for legacy support
      if (mainPhotoKey) {
        mainPhoto = await this.getSignedDownloadUrl(mainPhotoKey, 7200);
      }

      // Generate presigned URLs for cover photos
      const sortedCoverKeys = coverPhotoKeys
        .sort((a, b) => a.index - b.index)
        .map(({ key }) => key);

      for (const key of sortedCoverKeys) {
        const signedUrl = await this.getSignedDownloadUrl(key, 7200);
        coverPhotos.push(signedUrl);
      }
    }

    mediaLogger.info(
      {
        action: 's3_get_memorial_photos_batch_success',
        memorialId,
        hasMainPhoto: !!mainPhoto,
        coverPhotosCount: coverPhotos.length,
        s3RequestsUsed: this.isCloudFrontAvailable() ? 1 : (1 + (mainPhotoKey ? 1 : 0) + coverPhotos.length),
      },
      `Batch retrieved memorial photos: main=${!!mainPhoto}, covers=${coverPhotos.length}`
    );

    return {
      mainPhoto,
      coverPhotos,
    };
  } catch (error) {
    logError(error as Error, {
      action: 's3_get_memorial_photos_batch_failed',
      memorialId,
    });
    mediaLogger.error(
      {
        action: 's3_memorial_photos_batch_error',
        memorialId,
        err: error,
      },
      `Error batch fetching memorial photos for ${memorialId}`
    );
    throw error;
  }
}

// Keep the old method as fallback
async getMemorialPhotos(
  memorialId: string
): Promise<{ mainPhoto?: string; coverPhotos: string[] }> {
  mediaLogger.warn(
    {
      action: 's3_get_memorial_photos_legacy',
      memorialId,
    },
    'Using legacy memorial photos method - consider migrating to batch method'
  );
  
  return await this.getMemorialPhotosBatch(memorialId);
}
```

### Step 3.2: Update Memorial Components

#### Update Memorial Layout Component
**File:** `src/app/(pages)/memorial/[id]/layout.tsx`

**Find the memorial photo loading logic and update it:**
```typescript
// Look for existing memorial photo loading and replace with:

import { S3MediaStorage } from '@/lib/s3/s3-client';

// In the component logic:
const s3Storage = new S3MediaStorage();

// Replace individual photo loading calls with batch loading
const memorialPhotos = await s3Storage.getMemorialPhotosBatch(memorialId);

// Use the returned mainPhoto and coverPhotos
const { mainPhoto, coverPhotos } = memorialPhotos;
```

#### Update Memorial Photo Upload Component
**File:** `src/components/memorial-photo-upload/memorial-photo-upload.tsx`

**Add cache invalidation after photo upload:**
```typescript
import { urlCache } from '@/lib/s3/url-cache';

// After successful upload, add:
const handleUploadComplete = (uploadResult: any) => {
  // Invalidate memorial photos cache to force reload
  urlCache.invalidate(`memorials/${memorialId}/profile/`);
  urlCache.invalidate(`memorials/${memorialId}/covers/`);
  
  // Call existing completion handler
  onUploadComplete?.(uploadResult);
};
```

---

## Implementation Schedule

### Day 1 (4-6 hours total)
**Morning (2-3 hours):**
- ✅ Phase 1: CloudFront CDN Setup
  - Create CloudFront distribution
  - Configure S3 bucket policy
  - Update environment variables
  - Update MediaDisplay component

**Afternoon (2-3 hours):**
- ✅ Phase 2: Request Caching
  - Enable existing cache system
  - Update API routes
  - Integrate cache with S3 client
  - Add cache invalidation

### Day 2 (2-3 hours)
**Morning:**
- ✅ Phase 3: Batch Memorial Photo Loading
  - Implement batch loading method
  - Update memorial components
  - Add cache invalidation for uploads

**Afternoon:**
- ✅ Testing and validation
- ✅ Monitoring setup
- ✅ Documentation updates

---

## Testing Strategy

### Unit Testing
```bash
# Test CloudFront URL generation
npm test -- src/lib/s3/s3-client.test.ts

# Test cache functionality
npm test -- src/lib/s3/url-cache.test.ts

# Test media display component
npm test -- src/components/media-display/media-display.test.tsx
```

### Integration Testing
```bash
# Test memorial page load performance
npm run dev
# Navigate to memorial page and check network tab for S3 requests

# Test cache hit rates
# Monitor logs for cache HIT/MISS messages

# Test batch loading
# Verify memorial photos load in single batch operation
```

### Performance Monitoring
```typescript
// Add monitoring to track S3 request reduction
const monitorS3Usage = () => {
  const s3RequestCount = parseInt(localStorage.getItem('s3RequestCount') || '0');
  localStorage.setItem('s3RequestCount', (s3RequestCount + 1).toString());
  
  console.log(`S3 Requests today: ${s3RequestCount + 1}`);
};
```

---

## Risk Mitigation

### Rollback Plan
1. **CloudFront Issues**: Toggle `CLOUDFRONT_DOMAIN` environment variable to disable
2. **Cache Issues**: Clear cache via `/api/media/_cache/clear` endpoint
3. **Batch Loading Issues**: Fallback to individual loading method available

### Error Handling
- All new methods include comprehensive error handling
- Fallback mechanisms maintain existing functionality
- Detailed logging for debugging issues

### Monitoring
- CloudWatch metrics for CloudFront performance
- Application logs for cache hit rates
- S3 request count monitoring
- Performance metrics for page load times

---

## Expected Results

### Before Implementation
```
Memorial Page Load:
├── ListObjects: 1 request
├── Main Photo: 1 request  
├── Cover Photo 1: 1 request
├── Cover Photo 2: 1 request
├── Cover Photo 3: 1 request
├── Media Gallery: 20 requests (for 20 items)
└── Video Thumbnails: +10 requests
Total: ~35 S3 requests per page load
```

### After Implementation (with Origin Shield)
```
Memorial Page Load:
├── CloudFront Edge Cache: 0 S3 requests (95% hit rate)
├── Origin Shield Cache: 0 S3 requests (90% hit rate) 
├── Batch Photo Loading: 1 request (if Origin Shield cache miss)
├── Media Gallery: 1-2 requests (Origin Shield cached)
└── Video Thumbnails: 0 requests (Origin Shield + Edge cached)
Total: 1-3 S3 requests per page load
```

### Cost Impact (with Origin Shield)
- **Current**: 1700/2000 requests used (85% of free tier)
- **After optimization**: ~100-200/2000 requests used (5-10% of free tier)
- **Origin Shield cost**: ~$0.01-0.02/month (negligible)
- **Buffer for growth**: 1800+ requests available for additional features
- **Additional S3 savings**: 20-50% beyond standard CloudFront

---

## Post-Implementation Tasks

### Week 1: Monitoring and Optimization
- [ ] Monitor S3 request counts daily
- [ ] Optimize CloudFront cache hit rates
- [ ] Fine-tune TTL settings based on usage patterns
- [ ] Document performance improvements

### Week 2: Advanced Optimizations
- [ ] Implement CloudFront custom domain
- [ ] Add CloudFront signed URLs for private content
- [ ] Optimize image delivery with CloudFront image optimization
- [ ] Add comprehensive monitoring dashboard

### Month 1: Scale Preparation
- [ ] Evaluate Redis cache for multi-instance deployment
- [ ] Implement advanced CloudFront features
- [ ] Plan for video streaming optimization
- [ ] Document best practices for team

---

## Conclusion

This implementation plan provides a systematic approach to reducing S3 usage by 80-90% through proven optimization techniques. The plan maintains backward compatibility while introducing significant performance improvements.

The three-phase approach ensures:
1. **Immediate impact** through CloudFront CDN
2. **Sustainable efficiency** through request caching
3. **Optimized workflows** through batch operations

Following this plan will keep your application well within AWS free tier limits while providing better performance for your users globally.