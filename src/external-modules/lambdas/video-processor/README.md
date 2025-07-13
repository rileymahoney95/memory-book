# MemoryBook Video Processor Lambda

Automatically processes video files uploaded to S3 for the MemoryBook application. Generates optimized videos and thumbnails for fast loading on the memory wall.

## Overview

This Lambda function is triggered by S3 ObjectCreated events for video files, generates thumbnails and web-optimized videos using FFmpeg 7.0.2, uploads processed files back to S3, and updates DynamoDB with processing status and metadata.

## S3 Integration

### Input Patterns

- **Monitored Path**: `memorials/{memorialId}/media/*.{mp4,mov}`
- **Trigger Events**: `s3:ObjectCreated:*`
- **File Types**: `.mp4`, `.mov`

### Output Locations

- **Thumbnails**: `memorials/{memorialId}/thumbnails/{filename}.jpg` (max 320x240px at 1-second mark, aspect ratio preserved)
- **Processed Videos**: `memorials/{memorialId}/processed/{filename}.mov` (H.264/AAC, max 1280px width)

### S3 Permissions Required

```json
{
  "Effect": "Allow",
  "Action": ["s3:GetObject", "s3:PutObject"],
  "Resource": "arn:aws:s3:::memory-book-media-2/*"
}
```

## DynamoDB Integration

### Table: `Media`

**Primary Key**: `memorialId` (string), `mediaId` (string)

#### Read Operations

- **Query**: Finds media record by `memorialId` and filters by `s3Key`
- **Purpose**: Locate DynamoDB record corresponding to uploaded S3 file

#### Write Operations

Updates media record with processing results:

- `processingStatus`: `"completed"` | `"failed"`
- `width`: Video width (number)
- `height`: Video height (number)
- `duration`: Video duration in seconds (number)
- `thumbnailKey`: S3 key for generated thumbnail (string)
- `processedKey`: S3 key for optimized video (string)

### DynamoDB Permissions Required

```json
{
  "Effect": "Allow",
  "Action": ["dynamodb:Query", "dynamodb:UpdateItem"],
  "Resource": "arn:aws:dynamodb:us-east-1:*:table/Media"
}
```

## Processing Pipeline

1. **S3 Event Trigger** → Lambda receives ObjectCreated event
2. **Download** → Video file downloaded to `/tmp/input.mp4`
3. **Thumbnail Generation** → FFmpeg creates aspect-ratio-preserved JPEG (max 320x240) at 1-second mark
4. **Video Optimization** → FFmpeg encodes H.264/AAC with web-friendly settings
5. **S3 Upload** → Both files uploaded to organized directory structure
6. **Metadata Extraction** → FFprobe gets video dimensions and duration
7. **DynamoDB Update** → Media record updated with processing results

## Dependencies

### Lambda Layer

- **ARN**: `arn:aws:lambda:us-east-1:676206933678:layer:ffmpeg-layer-2025:1`
- **Contents**: FFmpeg 7.0.2 + FFprobe static binaries for Amazon Linux 2023
- **Size**: 56MB (optimized)

### Node.js Dependencies

```json
{
  "@aws-sdk/client-dynamodb": "^3.738.0",
  "@aws-sdk/client-s3": "^3.740.0",
  "@aws-sdk/lib-dynamodb": "^3.738.0",
  "fluent-ffmpeg": "^2.1.2"
}
```

## Configuration

### Environment Variables

- `DYNAMO_TABLE_NAME`: DynamoDB table name (defaults to `"Media"`)

### Lambda Settings

- **Runtime**: Node.js 22.x
- **Memory**: 3008 MB (required for video processing)
- **Timeout**: 900 seconds (15 minutes)
- **Architecture**: x86_64

## Deployment

### Prerequisites

```bash
# Set AWS profile for MemoryBook environment
export AWS_PROFILE=memorybook

# Ensure you're in the project root directory
cd /path/to/memory-book
```

### Quick Deploy (Most Common)

```bash
# Navigate to video-processor directory
cd src/external-modules/lambdas/video-processor/

# Package and deploy in one command
zip -r video-processor.zip index.js package.json node_modules/ && \
aws lambda update-function-code \
  --function-name video-processor \
  --zip-file fileb://video-processor.zip
```

### Detailed Deploy Steps

```bash
# Navigate to video-processor directory
cd src/external-modules/lambdas/video-processor/

# Package Lambda function with dependencies
zip -r video-processor.zip index.js package.json node_modules/

# Deploy to AWS Lambda
aws lambda update-function-code \
  --function-name video-processor \
  --zip-file fileb://video-processor.zip

# Verify deployment
aws lambda get-function --function-name video-processor --query 'Configuration.LastModified'
```

### Deploy New Layer (if needed)

```bash
# Build layer (from project root)
cd lambda-layer && ./build-layer.sh

# Upload to S3 (required for 50MB+ layers)
aws s3 cp ffmpeg-minimal-2025.zip s3://memory-book-media-2/lambda-layers/

# Create layer version
aws lambda publish-layer-version \
  --layer-name ffmpeg-layer-2025 \
  --content S3Bucket=memory-book-media-2,S3Key=lambda-layers/ffmpeg-minimal-2025.zip \
  --compatible-runtimes nodejs22.x \
  --description "FFmpeg 7.0.2 layer for MemoryBook video processing"

# Update function to use new layer
aws lambda update-function-configuration \
  --function-name video-processor \
  --layers "arn:aws:lambda:us-east-1:676206933678:layer:ffmpeg-layer-2025:NEW_VERSION"
```

### Create Function (initial setup)

```bash
aws lambda create-function \
  --function-name video-processor \
  --runtime nodejs22.x \
  --role arn:aws:iam::676206933678:role/service-role/video-processor-role-pc07jypx \
  --handler index.handler \
  --zip-file fileb://video-processor.zip \
  --timeout 900 \
  --memory-size 3008 \
  --layers "arn:aws:lambda:us-east-1:676206933678:layer:ffmpeg-layer-2025:1" \
  --environment Variables='{DYNAMO_TABLE_NAME=Media}'
```

## Monitoring

### CloudWatch Logs

- **Log Group**: `/aws/lambda/video-processor`
- **Key Metrics**: Processing duration, memory usage, error rates

### Success Indicators

```
INFO Processing 1 S3 event(s)
INFO FFmpeg path set to: /opt/bin/ffmpeg
INFO Starting video processing: memorials/.../filename.mov
INFO Thumbnail generated: /tmp/thumbnail.jpg
INFO Video processing completed: /tmp/processed.mp4
INFO Successfully uploaded processed files to S3
INFO ✅ Successfully processed video: ...
```

### Error Patterns

- `spawn /opt/bin/ffmpeg ENOENT` → Layer not attached or incorrect paths
- `No DynamoDB record found` → Path extraction issue or missing media record
- `RequestEntityTooLargeException` → Layer too large (use S3 upload method)
- `Runtime.NodeJsExit` → Missing `.run()` on FFmpeg operations

## Troubleshooting

### Common Issues

**FFmpeg not found**

- Verify layer is attached: Check Lambda configuration → Layers
- Ensure correct layer ARN for your region

**Path processing errors**

- Verify S3 key format: `memorials/{uuid}/media/{filename}.mov`
- Check memorial ID extraction logic in code

**DynamoDB record not found**

- Ensure media record exists before video upload
- Verify `s3Key` field matches actual S3 object key

**Timeout errors**

- Increase memory allocation (more memory = faster processing)
- Consider file size limits (current timeout supports ~2GB videos)

### Testing

```bash
# Manual invocation with test event
aws lambda invoke \
  --function-name video-processor \
  --payload fileb://test-event.json \
  response.json
```

## Architecture Notes

- **Platform**: Amazon Linux 2023 (Node.js 22.x runtime)
- **FFmpeg Version**: 7.0.2 (latest static build with full codec support)
- **Processing Location**: Lambda `/tmp` directory (512MB ephemeral storage)
- **Concurrent Executions**: Supports multiple simultaneous video uploads
- **Error Handling**: Graceful degradation - failed videos don't block others
