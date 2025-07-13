# Video Thumbnail Implementation Plan

## Current System Analysis

### Database Schema
The `MediaRecord` interface already supports thumbnails:
```typescript
// src/lib/dynamo/types/media.record.ts
export interface MediaRecord {
  thumbnailKey?: string;     // S3 key for thumbnail
  processedKey?: string;     // S3 key for processed video
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  width?: number;
  height?: number;
  duration?: number;
  // ... other fields
}
```

### Frontend Implementation
Both memory wall components already handle thumbnails:

**Memory Wall (`themed-memory-wall.tsx:485-495`)**:
```typescript
const getThumbnailSource = (memory: Memory) => {
  if (memory.type === 'image') {
    return getMediaSource(memory);
  }
  
  if (memory.thumbnailKey) {
    return getCloudFrontUrl(memory.thumbnailKey);
  }
  
  return getVideoPlaceholderDataUrl(); // SVG fallback
};
```

**Media Gallery (`media-gallery-client.tsx:157-169`)**:
```typescript
const getThumbnailSource = (media: MediaRecord) => {
  if (media.mediaType === 'image') {
    return getMediaSource(media);
  }
  
  if (media.thumbnailKey) {
    return getCloudFrontUrl(media.thumbnailKey);
  }
  
  return getVideoPlaceholderDataUrl(); // SVG fallback
};
```

### Infrastructure Ready
- **Lambda Layer**: Pre-built with ffmpeg and sharp (`lambda-layer/nodejs/package.json`)
- **Video Processor**: Commented Lambda with complete ffmpeg pipeline (`src/external-modules/lambdas/video-processor/index.ts`)
- **S3 Structure**: Supports `processed/` and `thumbnails/` directories
- **CloudFront**: Media delivery optimized

## Implementation Options

### Option 1: Server-side Lambda Processing (Recommended)

**Architecture:**
```
Video Upload → S3 Event → Lambda Processor → Generate Thumbnail → Update DynamoDB
```

**Benefits:**
- Consistent thumbnail quality
- Automatic processing pipeline
- Leverages existing infrastructure
- Scalable solution
- No client-side processing overhead

**Implementation Steps:**

#### Phase 1: Reactivate Video Processor Lambda (2-3 hours)

1. **Uncomment and enhance video processor**:
   ```typescript
   // src/external-modules/lambdas/video-processor/index.ts
   export const handler = async (event: S3Event) => {
     for (const record of event.Records) {
       const bucket = record.s3.bucket.name;
       const key = decodeURIComponent(record.s3.object.key);
       
       // Process only videos, skip already processed
       if (!key.includes('/video/') || key.startsWith('processed/')) {
         continue;
       }
       
       await processVideo(bucket, key);
     }
   };
   ```

2. **Set up S3 event trigger**:
   ```json
   {
     "Rules": [{
       "Name": "video-processing-trigger",
       "Filter": {
         "Key": {
           "FilterRules": [{
             "Name": "prefix",
             "Value": "memorials/"
           }, {
             "Name": "suffix", 
             "Value": ".mp4"
           }]
         }
       },
       "CloudWatchConfiguration": {
         "CloudWatchRoleArn": "arn:aws:iam::account:role/service-role/s3-lambda-role"
       },
       "LambdaConfiguration": {
         "LambdaFunctionArn": "arn:aws:lambda:region:account:function:video-processor"
       }
     }]
   }
   ```

3. **Configure IAM permissions**:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": [
           "s3:GetObject",
           "s3:PutObject"
         ],
         "Resource": "arn:aws:s3:::your-bucket/*"
       },
       {
         "Effect": "Allow",
         "Action": [
           "dynamodb:UpdateItem",
           "dynamodb:GetItem"
         ],
         "Resource": "arn:aws:dynamodb:region:account:table/Media"
       }
     ]
   }
   ```

#### Phase 2: Enhanced Thumbnail Generation (3-4 hours)

1. **Multi-size thumbnail generation**:
   ```typescript
   const generateThumbnails = async (inputPath: string, workdir: string) => {
     const sizes = [
       { name: 'small', size: '320x240' },
       { name: 'medium', size: '640x480' },
       { name: 'large', size: '1280x720' }
     ];
     
     return Promise.all(sizes.map(({ name, size }) => 
       new Promise((resolve, reject) => {
         ffmpeg(inputPath)
           .screenshots({
             timestamps: ['00:00:01'],
             filename: `thumbnail_${name}.jpg`,
             folder: workdir,
             size: size,
           })
           .on('end', resolve)
           .on('error', reject);
       })
     ));
   };
   ```

2. **S3 thumbnail storage structure**:
   ```
   memorials/{memorialId}/video/{uuid}/original.mp4
   memorials/{memorialId}/video/{uuid}/processed.mp4
   memorials/{memorialId}/video/{uuid}/thumbnails/small.jpg
   memorials/{memorialId}/video/{uuid}/thumbnails/medium.jpg
   memorials/{memorialId}/video/{uuid}/thumbnails/large.jpg
   ```

3. **DynamoDB update with thumbnail metadata**:
   ```typescript
   await dynamoClient.updateItem({
     TableName: 'Media',
     Key: { memorialId, mediaId },
     UpdateExpression: 'SET processingStatus = :status, thumbnailKey = :thumbnail, processedKey = :processed, #w = :width, #h = :height, duration = :duration',
     ExpressionAttributeNames: {
       '#w': 'width',
       '#h': 'height'
     },
     ExpressionAttributeValues: {
       ':status': 'completed',
       ':thumbnail': `${keyPrefix}/thumbnails/medium.jpg`,
       ':processed': `${keyPrefix}/processed.mp4`,
       ':width': metadata.width,
       ':height': metadata.height,
       ':duration': metadata.duration
     }
   });
   ```

#### Phase 3: Frontend Integration and Testing (1-2 hours)

1. **Update memory wall loading states**:
   ```typescript
   // themed-memory-wall.tsx
   {memory.processingStatus === 'processing' && (
     <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-60'>
       <div className='text-center text-white'>
         <svg className='animate-spin h-8 w-8 mx-auto mb-2'>
           {/* Loading spinner */}
         </svg>
         <p className='text-sm font-medium'>Processing video...</p>
       </div>
     </div>
   )}
   ```

2. **Test thumbnail generation**:
   - Upload a test video file
   - Verify Lambda processes it automatically
   - Check thumbnail appears in memory wall
   - Confirm thumbnail loads correctly in modal view

3. **Error handling**:
   - Add error states for failed processing
   - Implement retry mechanism for failed thumbnails
   - Ensure graceful fallback to SVG placeholder

### Option 2: Client-side Thumbnail Generation (Quick Implementation)

**Architecture:**
```
Video Selection → Canvas API → Generate Thumbnail → Upload with Video
```

**Benefits:**
- Immediate preview
- No server processing delay
- Simpler implementation
- Works with existing upload flow

**Implementation Steps:**

#### Phase 1: Browser-based Thumbnail Creation (2-3 hours)

1. **Video thumbnail generator utility**:
   ```typescript
   // src/lib/utils/video-thumbnail.ts
   export const generateVideoThumbnail = async (
     videoFile: File,
     time: number = 1
   ): Promise<string> => {
     return new Promise((resolve, reject) => {
       const video = document.createElement('video');
       const canvas = document.createElement('canvas');
       const ctx = canvas.getContext('2d');
       
       video.onloadedmetadata = () => {
         canvas.width = video.videoWidth;
         canvas.height = video.videoHeight;
         video.currentTime = time;
       };
       
       video.onseeked = () => {
         if (ctx) {
           ctx.drawImage(video, 0, 0);
           const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.8);
           resolve(thumbnailDataUrl);
         }
       };
       
       video.onerror = reject;
       video.src = URL.createObjectURL(videoFile);
     });
   };
   ```

2. **Enhanced media upload component**:
   ```typescript
   // src/components/media-upload/media-upload.tsx
   const handleVideoUpload = async (file: File) => {
     setIsGeneratingThumbnail(true);
     
     try {
       // Generate thumbnail
       const thumbnailDataUrl = await generateVideoThumbnail(file);
       
       // Convert to blob for upload
       const thumbnailBlob = await fetch(thumbnailDataUrl).then(r => r.blob());
       
       // Upload both video and thumbnail
       const [videoUpload, thumbnailUpload] = await Promise.all([
         uploadToS3(file, 'video'),
         uploadToS3(thumbnailBlob, 'image', 'thumbnail')
       ]);
       
       // Save to DynamoDB with thumbnail reference
       await createMediaRecord({
         ...videoUpload,
         thumbnailKey: thumbnailUpload.key
       });
       
     } catch (error) {
       console.error('Error generating thumbnail:', error);
     } finally {
       setIsGeneratingThumbnail(false);
     }
   };
   ```

#### Phase 2: Immediate Preview Integration (1-2 hours)

1. **Preview component with thumbnail**:
   ```typescript
   const VideoPreview = ({ file, thumbnail }: { file: File, thumbnail: string }) => (
     <div className='relative aspect-video bg-gray-100 rounded-lg overflow-hidden'>
       <img 
         src={thumbnail} 
         alt="Video thumbnail" 
         className='w-full h-full object-cover'
       />
       <div className='absolute inset-0 flex items-center justify-center'>
         <div className='bg-black bg-opacity-50 rounded-full p-3'>
           <PlayIcon className='w-8 h-8 text-white' />
         </div>
       </div>
       <div className='absolute bottom-2 right-2 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded'>
         {formatFileSize(file.size)}
       </div>
     </div>
   );
   ```

### Option 3: Hybrid Approach (Best UX)

**Architecture:**
```
Video Upload → Client Thumbnail (immediate) → Server Processing (background) → Replace with HQ Thumbnail
```

**Benefits:**
- Immediate user feedback
- High-quality final thumbnails
- Progressive enhancement
- Best of both worlds

**Implementation:**
1. Generate client-side thumbnail for immediate preview
2. Upload video with client thumbnail
3. Lambda processes video in background
4. Replace client thumbnail with server-generated version
5. Update UI with processing status

## Selected Implementation: Option 1 (Server-side Lambda)

### Timeline (Updated - No Batch Processing Needed)
- **Phase 1**: 2-3 hours (Lambda reactivation)
- **Phase 2**: 3-4 hours (thumbnail generation)
- **Phase 3**: 1-2 hours (frontend updates and testing)

**Total estimated time: 6-9 hours**

### Key Files to Modify

1. **Lambda Processor**: `src/external-modules/lambdas/video-processor/index.ts`
2. **Memory Wall**: `src/app/(pages)/memorial/[id]/memories/themed-memory-wall.tsx` (minimal changes)
3. **Media Gallery**: `src/app/(pages)/memorial/[id]/memories/media-gallery-client.tsx` (minimal changes)
4. **Media Client**: `src/lib/dynamo/media-client.ts` (if needed for status updates)

### Infrastructure Requirements

1. **Lambda Configuration**:
   - Runtime: Node.js 18.x
   - Memory: 3008 MB (for video processing)
   - Timeout: 15 minutes
   - Environment: S3_BUCKET_NAME, DYNAMODB_TABLE_NAME

2. **S3 Event Trigger**:
   - Event type: Object Created
   - Prefix: memorials/
   - Suffix: .mp4, .mov, .avi

3. **IAM Permissions**:
   - S3: GetObject, PutObject
   - DynamoDB: UpdateItem, GetItem
   - CloudWatch: Logs

### Testing Strategy

1. **Unit Tests**: Thumbnail generation logic
2. **Integration Tests**: End-to-end video processing
3. **Performance Tests**: Large file processing
4. **Manual Testing**: Upload videos and verify thumbnails appear

### Monitoring and Alerts

1. **CloudWatch Metrics**:
   - Processing duration
   - Success/failure rates
   - Queue depth

2. **Alarms**:
   - High failure rate
   - Processing timeouts

### Rollback Plan

1. **Graceful Degradation**: SVG placeholders continue to work
2. **Feature Flag**: Enable/disable processing via environment variable
3. **Lambda Disable**: Remove S3 event trigger if issues arise

## Next Steps

1. **Phase 1**: Start with Lambda reactivation
2. **Test**: Process a single video end-to-end
3. **Phase 2**: Add multi-size thumbnails and enhanced processing
4. **Phase 3**: Frontend testing and error handling
5. **Monitor**: Set up basic alerting and metrics

This implementation leverages your existing infrastructure while providing a robust, scalable solution for video thumbnails that will significantly improve the user experience on your memory wall. Since you're not yet in production, we can skip the batch processing complexity and focus on getting the core functionality working smoothly for new video uploads.