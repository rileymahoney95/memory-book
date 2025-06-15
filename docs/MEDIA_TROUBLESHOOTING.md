# Media Gallery Troubleshooting Guide

## Issue: "NoSuchKey" Errors and Missing Images

### Problem

The media gallery was displaying broken image placeholders because DynamoDB contains media records that reference S3 files that no longer exist. This causes:

- `NoSuchKey` errors in the API logs
- Broken image placeholders in the gallery
- Poor user experience

### Root Causes

1. **Orphaned Records**: Media records exist in DynamoDB but corresponding S3 files were deleted
2. **Upload Failures**: Files failed to upload to S3 but metadata was still created
3. **Manual S3 Cleanup**: Files were manually deleted from S3 without cleaning up DynamoDB records

### Solution Implemented

#### 1. Fixed API Error Handling

**File**: `src/app/api/media/[...key]/route.ts`

- Now returns proper 404 status for missing files instead of 500
- Specific handling for `NoSuchKey` errors from S3
- Reduces error log noise for missing files

#### 2. Frontend Graceful Degradation

**File**: `src/app/(pages)/memorial/[id]/memories/media-gallery-client.tsx`

- Added inline SVG placeholders for broken images and videos
- No dependency on external placeholder files
- Automatic fallback when images fail to load
- Both gallery thumbnails and modal view handle missing media

#### 3. Admin Cleanup Utility

**File**: `src/app/api/admin/media-cleanup/route.ts`

- Identifies orphaned DynamoDB records
- Can run in dry-run mode to preview cleanup
- Requires admin authentication
- Safely removes orphaned records

## Usage

### Running Media Cleanup

```bash
# Dry run (preview only)
curl -X POST /api/admin/media-cleanup \
  -H "Content-Type: application/json" \
  -d '{"memorialId": "your-memorial-id", "dryRun": true}'

# Actual cleanup (removes orphaned records)
curl -X POST /api/admin/media-cleanup \
  -H "Content-Type: application/json" \
  -d '{"memorialId": "your-memorial-id", "dryRun": false}'
```

### Response Format

```json
{
  "memorialId": "89496519-a831-4ac6-8fb0-44f5bc305c6a",
  "totalRecords": 15,
  "validRecords": 12,
  "orphanedRecords": 3,
  "orphaned": [
    {
      "mediaId": "1750009200511",
      "s3Key": "memorials/.../image/1750009200511-Sarah birthday card bedners.jpg",
      "originalFileName": "Sarah birthday card bedners.jpg",
      "uploadedAt": "2025-06-15T18:06:55.000Z"
    }
  ],
  "dryRun": true,
  "message": "Dry run completed - no records were deleted"
}
```

## Prevention Strategies

### 1. Transactional Uploads

Ensure both S3 upload AND DynamoDB record creation succeed or both fail:

```typescript
// In upload flow
try {
  await s3Upload();
  await dynamoCreate();
} catch (error) {
  // Rollback both operations
  await s3Delete(); // If S3 succeeded but DynamoDB failed
  throw error;
}
```

### 2. Background Verification

Implement periodic checks to identify and clean up orphaned records:

```typescript
// Run weekly via cron job
const orphanedRecords = await findOrphanedRecords();
await cleanupOrphanedRecords(orphanedRecords);
```

### 3. Upload Validation

Add validation to ensure files actually exist before creating records:

```typescript
const fileExists = await s3Storage.checkObjectExists(s3Key);
if (!fileExists) {
  throw new Error('File not found in S3');
}
```

## Configuration

### Admin Authentication

Set the admin email in your environment variables:

```bash
ADMIN_EMAIL=your-admin@example.com
```

### Error Monitoring

Monitor these error patterns:

- `NoSuchKey` errors from S3
- 404 responses from `/api/media/[...key]` endpoints
- Frontend console warnings about missing images

## Current Status

✅ Fixed immediate display issues with placeholders  
✅ Proper API error responses (404 instead of 500)  
✅ Admin cleanup utility available  
✅ Prevention strategies documented

The gallery now gracefully handles missing files and provides tools to clean up the underlying data inconsistencies.
