# AWS S3 Usage Analysis Report
**Date:** June 25, 2025  
**Account:** <AWS_ACCOUNT_ID>  
**Free Tier Status:** 85% of 2000 S3 requests used (1700/2000 requests)

## Executive Summary

Your S3 usage is high primarily due to **architectural inefficiencies** in how media files are served. The current implementation makes **multiple S3 API requests per image/video display**, which quickly exhausts your free tier limit of 2000 requests per month.

## Root Cause Analysis

### 1. **Direct S3 API Serving Pattern** 🚨 **HIGH IMPACT**

**File:** `src/app/api/media/[...key]/route.ts:48-50`
```typescript
const s3Storage = new S3MediaStorage();
const s3Response = await s3Storage.getObjectDirect(s3Key);
```

**Issue:** Every media file served makes a direct S3 `GetObject` API call. This bypasses caching and creates 1:1 request ratio.

**Impact:** Each image/video displayed = 1 S3 request

### 2. **Presigned URL Generation** 🚨 **HIGH IMPACT**

**File:** `src/lib/s3/s3-client.ts:53-60`
```typescript
async getSignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
  return await getSignedUrl(this.s3Client, command, { expiresIn });
}
```

**Issue:** Every presigned URL generation = 1 S3 API request

**Frequency:** Called for:
- Memorial photos (`getMemorialPhotos`: lines 589-594)
- Media uploads (each upload generates presigned POST)
- Media display in galleries

### 3. **Multiple Requests Per Media Item** 🚨 **HIGH IMPACT**

**File:** `src/components/media-display/media-display.tsx:17-24`
```typescript
const imageUrl = `/api/media/${metadata.processingStatus === 'completed' ? metadata.processedKey : metadata.s3Key}`;
const thumbnailUrl = metadata.thumbnailKey ? `/api/media/${metadata.thumbnailKey}` : undefined;
```

**Issue:** Video content generates **2-3 S3 requests**:
1. Original file request
2. Thumbnail request  
3. Processed file request (if available)

### 4. **Memorial Photo Loading Pattern** 🔶 **MEDIUM IMPACT**

**File:** `src/lib/s3/s3-client.ts:575-597`
```typescript
const response = await this.s3Client.send(command); // ListObjectsV2 = 1 request
for (const obj of response.Contents || []) {
  if (key.includes('/profile/main-')) {
    mainPhoto = await this.getSignedDownloadUrl(key, 7200); // +1 request per photo
  }
}
```

**Issue:** Memorial page loads generate multiple requests:
- 1 `ListObjects` request
- 1 `GetSignedUrl` request per photo found

### 5. **Upload Flow Request Pattern** 🔶 **MEDIUM IMPACT**

**File:** `src/app/api/media/upload/route.ts:140-147`
```typescript
const presignedData = await s3Storage.createUploadPresignedPost(...);
```

**Issue:** Each file upload generates:
1. 1 presigned POST generation request
2. 1 actual upload request to S3
3. 1 metadata verification request (sometimes)

### 6. **Admin Cleanup Operations** 🔶 **MEDIUM IMPACT**

**File:** `src/app/api/admin/media-cleanup/route.ts:44-46`
```typescript
for (const record of mediaRecords) {
  await s3Storage.getObjectDirect(record.s3Key); // 1 request per media file
}
```

**Issue:** Admin cleanup operations check every file's existence individually.

## Request Volume Breakdown

Based on code analysis, here's the estimated S3 request generation:

### Per Memorial Page Load:
- **Memorial photos**: 3-5 requests (ListObjects + SignedURL per photo)
- **Media gallery**: 10-50 requests (1 per media item displayed)
- **Thumbnails**: +50% more requests for video content
- **Total per page load**: **15-100+ requests**

### Per Upload:
- **Presigned URL generation**: 1 request
- **Upload completion**: 1 request  
- **Total per upload**: **2 requests**

### Per Media Display:
- **Images**: 1 request each
- **Videos**: 2-3 requests each (original + thumbnail + processed)

## Quick Impact Calculation

If you have:
- 5 memorials with 10 photos each = 50 photos
- Each memorial page viewed 3 times = 150 photo loads
- Plus upload activities and admin operations
- **Result**: 1700+ requests used (85% of free tier)

## Immediate Solutions (Priority Order)

### 🚨 **CRITICAL - Implement Immediately**

#### 1. Enable CloudFront CDN
**Impact**: Reduces S3 requests by 80-90%
**Implementation time**: 2-3 hours

```typescript
// Replace in media-display.tsx
const imageUrl = process.env.CLOUDFRONT_DOMAIN 
  ? `https://${process.env.CLOUDFRONT_DOMAIN}/${metadata.s3Key}`
  : `/api/media/${metadata.s3Key}`;
```

#### 2. Implement Request Caching
**Impact**: Reduces repeat requests by 70%
**File**: Already partially implemented in `src/lib/s3/url-cache.ts`

```typescript
// Enable the existing cache system
const cachedUrl = await urlCache.getOrGenerate(s3Key, () => 
  s3Storage.getSignedDownloadUrl(s3Key)
);
```

### 🔶 **HIGH PRIORITY - Next 1-2 Days**

#### 3. Batch Memorial Photo Loading
**Current**: 1 request per photo
**Solution**: Load all photos in single request

```typescript
// Replace multiple getSignedDownloadUrl calls with batch operation
async getMemorialPhotosBatch(memorialId: string): Promise<{mainPhoto?: string, coverPhotos: string[]}> {
  const command = new ListObjectsV2Command({
    Bucket: this.bucket,
    Prefix: `memorials/${memorialId}/`,
  });
  
  const response = await this.s3Client.send(command); // Only 1 request
  // Process all photos from single response
}
```

#### 4. Implement Thumbnail Pre-generation
**Current**: Generate thumbnails on-demand
**Solution**: Pre-generate during upload via Lambda

### 🟡 **MEDIUM PRIORITY - Next Week**

#### 5. Use S3 Static Website Hosting for Public Content
**Impact**: Eliminates API requests for public memorial photos
**Setup**: Configure S3 bucket for static website hosting

#### 6. Implement Request Deduplication
**Solution**: Add request deduplication middleware to prevent duplicate concurrent requests

## Long-term Architecture Recommendations

### 1. **CloudFront + S3 Architecture**
```
User Request → CloudFront CDN → S3 (if not cached)
Benefits: 90% request reduction, global performance, cost savings
```

### 2. **Hybrid Storage Strategy**
- **Public content** (memorial photos): Direct S3 public URLs
- **Private content** (user uploads): Presigned URLs with caching
- **Processed content**: CloudFront with long TTL

### 3. **Media Processing Pipeline**
```
Upload → S3 → Lambda Processing → Thumbnail Generation → CloudFront Invalidation
```

## Monitoring Recommendations

### 1. **Add S3 Request Monitoring**
```typescript
// Add to existing logger
mediaLogger.info({
  action: 's3_request_count',
  daily_requests: requestCount,
  remaining_free_tier: 2000 - requestCount
});
```

### 2. **CloudWatch Metrics**
- Track S3 `GetObject` requests per day
- Monitor CloudFront hit/miss ratio
- Alert when approaching free tier limits

## Cost Impact Analysis

### Current Monthly Costs (Estimated):
- **S3 Requests**: $0.00 (within free tier, but at 85% capacity)
- **S3 Storage**: ~$0.50-2.00/month (depending on storage volume)
- **Data Transfer**: Minimal (under free tier)

### With CloudFront (Estimated):
- **S3 Requests**: $0.00 (90% reduction, well within free tier)
- **CloudFront**: $0.10-0.50/month (includes 1TB free tier)
- **Total Savings**: Prevents overage charges + improves performance

## Action Items

### **This Week (Critical)**
- [ ] Deploy CloudFront distribution
- [ ] Update media URLs to use CloudFront
- [ ] Enable existing URL caching system
- [ ] Add S3 request monitoring

### **Next Week (Important)**  
- [ ] Implement batch photo loading
- [ ] Add thumbnail pre-generation
- [ ] Configure S3 static hosting for public content

### **Within Month (Optimization)**
- [ ] Implement request deduplication
- [ ] Add comprehensive monitoring
- [ ] Optimize media processing pipeline

## Files Requiring Changes

### **High Priority**
1. `src/components/media-display/media-display.tsx` - Update image URLs
2. `src/lib/s3/s3-client.ts` - Enable caching, batch operations  
3. `src/app/api/media/[...key]/route.ts` - Add caching middleware

### **Medium Priority**
4. `src/app/(pages)/memorial/[id]/memories/` - Optimize gallery loading
5. Environment configuration - Add CloudFront domain

## Conclusion

Your high S3 usage is architectural, not content-volume related. The **1:1 request-to-display ratio** is the primary issue. Implementing CloudFront CDN and enabling the existing caching system will immediately reduce your S3 requests by 80-90%, keeping you well within free tier limits while dramatically improving performance.

The current codebase already has the foundation for optimization (URL caching system exists but isn't fully utilized). This makes the fix implementation straightforward and low-risk.