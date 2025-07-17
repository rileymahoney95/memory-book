/**
 * MemoryBook Video Processor Lambda
 *
 * This Lambda function automatically processes video files uploaded to S3 for the MemoryBook application.
 * It generates optimized videos and thumbnails for memory wall display, ensuring fast loading and
 * consistent quality across the platform.
 *
 * Processing Pipeline:
 * 1. Triggered by S3 ObjectCreated events for video files (.mp4, .mov)
 * 2. Downloads video from S3 to Lambda's /tmp directory
 * 3. Generates thumbnail image at 1-second mark (640 px max-width, Retina-ready)
 * 4. Creates optimized MP4 with web-friendly encoding (H.264/AAC, max 1280px width)
 * 5. Uploads processed files back to S3 in organized directory structure
 * 6. Updates DynamoDB Media record with processing status and metadata
 *
 * S3 Directory Structure:
 * - Input:  memorials/memorialId/media/filename.mp4 (original upload)
 * - Output: memorials/memorialId/processed/filename.mp4 (optimized video)
 *           memorials/memorialId/thumbnails/filename.jpg (thumbnail image)
 *
 * Required Environment Variables:
 * - DYNAMO_TABLE_NAME: DynamoDB table name for Media records (defaults to 'Media')
 *
 * Required IAM Permissions:
 * - s3:GetObject, s3:PutObject on media bucket
 * - dynamodb:Query, dynamodb:UpdateItem on Media table
 * - logs:CreateLogGroup, logs:CreateLogStream, logs:PutLogEvents
 *
 * Lambda Configuration:
 * - Runtime: Node.js 18.x or later
 * - Memory: 3008 MB (required for video processing)
 * - Timeout: 15 minutes (for large video files)
 * - Layer: ffmpeg-sharp-layer (contains ffmpeg and sharp binaries)
 */

import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  UpdateCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import ffmpeg from 'fluent-ffmpeg';
import { createWriteStream, createReadStream } from 'fs';
import { join } from 'path';

const s3Client = new S3Client({});
const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// Configure ffmpeg path for Lambda environment
function configureFFmpeg() {
  // Try different possible paths for ffmpeg binary
  const possiblePaths = [
    '/opt/bin/ffmpeg', // Custom layer path
    '/usr/bin/ffmpeg', // System path
    '/usr/local/bin/ffmpeg', // Alternative system path
    'ffmpeg', // PATH lookup
  ];

  for (const path of possiblePaths) {
    try {
      ffmpeg.setFfmpegPath(path);
      console.log(`FFmpeg path set to: ${path}`);
      break;
    } catch (error) {
      console.log(`Failed to set ffmpeg path to ${path}: ${error.message}`);
    }
  }

  // Also try to set ffprobe path
  const possibleProbePaths = [
    '/opt/bin/ffprobe', // Custom layer path
    '/usr/bin/ffprobe', // System path
    '/usr/local/bin/ffprobe', // Alternative system path
    'ffprobe', // PATH lookup
  ];

  for (const path of possibleProbePaths) {
    try {
      ffmpeg.setFfprobePath(path);
      console.log(`FFprobe path set to: ${path}`);
      break;
    } catch (error) {
      console.log(`Failed to set ffprobe path to ${path}: ${error.message}`);
    }
  }
}

export const handler = async (event) => {
  console.log(`Processing ${event.Records.length} S3 event(s)`);

  // Configure ffmpeg paths
  configureFFmpeg();

  // Add Lambda layer bin directory to PATH
  if (process.env.PATH) {
    process.env.PATH = `/opt/bin:${process.env.PATH}`;
  } else {
    process.env.PATH = '/opt/bin';
  }

  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key);

    // Skip non-media paths and already processed files
    if (!key.includes('/media/') || key.startsWith('processed/')) {
      console.log(`Skipping non-media path: ${key}`);
      continue;
    }

    // Accept both .mp4 and .mov files
    if (
      !key.toLowerCase().endsWith('.mp4') &&
      !key.toLowerCase().endsWith('.mov')
    ) {
      console.log(`Skipping non-video file: ${key}`);
      continue;
    }

    console.log(`Starting video processing: ${key}`);

    const workdir = '/tmp';
    const inputPath = join(workdir, 'input.mp4');
    const thumbnailPath = join(workdir, 'thumbnail.jpg');
    const outputPath = join(workdir, 'processed.mp4');

    try {
      // Verify S3 object exists before processing
      try {
        await s3Client.send(
          new HeadObjectCommand({
            Bucket: bucket,
            Key: key,
          })
        );
        console.log(`Confirmed S3 object exists: ${key}`);
      } catch (error) {
        console.error(`S3 object not found: ${key}`, error.message);
        continue; // Skip this record
      }

      // Download video file to Lambda temp storage
      console.log(`Downloading video from S3: ${key}`);
      const { Body } = await s3Client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
        })
      );

      const writeStream = createWriteStream(inputPath);
      await new Promise((resolve, reject) => {
        Body.pipe(writeStream).on('finish', resolve).on('error', reject);
      });
      console.log(`Video downloaded successfully: ${inputPath}`);

      // Generate thumbnail at 1-second mark with preserved aspect ratio
      console.log(`Generating thumbnail: ${thumbnailPath}`);
      await new Promise((resolve, reject) => {
        ffmpeg(inputPath)
          .seekInput(1) // Seek to 1 second
          .outputOptions([
            '-vframes 1', // Extract only one frame
            '-vf scale=640:-2:force_original_aspect_ratio=decrease', // Preserve aspect ratio, max width 640px (2× for Hi-DPI)
            '-f image2', // Output as image
          ])
          .output(thumbnailPath)
          .on('end', () => {
            console.log(`Thumbnail generated: ${thumbnailPath}`);
            resolve();
          })
          .on('error', (err) => {
            console.error(`Thumbnail generation failed: ${err.message}`);
            reject(err);
          })
          .run();
      });

      // Extract video metadata using ffprobe to determine processing strategy
      console.log(`Extracting video metadata...`);
      const metadata = await new Promise((resolve, reject) => {
        ffmpeg.ffprobe(inputPath, (err, metadata) => {
          if (err) {
            console.error(`Failed to extract metadata: ${err.message}`);
            reject(err);
          } else {
            // Find the video and audio streams
            const videoStream = metadata.streams.find(
              (stream) => stream.codec_type === 'video'
            );
            const audioStream = metadata.streams.find(
              (stream) => stream.codec_type === 'audio'
            );

            if (!videoStream) {
              console.error('No video stream found in metadata');
              reject(new Error('No video stream found'));
              return;
            }

            const width = videoStream.width || 0;
            const height = videoStream.height || 0;
            const duration = metadata.format.duration || 0;
            const videoCodec = videoStream.codec_name || '';
            const audioCodec = audioStream?.codec_name || '';

            console.log(
              `Video metadata: ${width}x${height}, ${duration.toFixed(
                1
              )}s, video: ${videoCodec}, audio: ${audioCodec}`
            );

            resolve({
              width,
              height,
              duration,
              videoCodec,
              audioCodec,
              videoStream,
              audioStream,
            });
          }
        });
      });

      // Determine if we can skip re-encoding (stream copy)
      const canSkipReencode =
        metadata.videoCodec === 'h264' &&
        metadata.width <= 1280 &&
        metadata.audioCodec === 'aac';

      // Process video with optimal strategy
      console.log(`Processing video: ${outputPath}`);
      if (canSkipReencode) {
        console.log(
          `Video already optimized (H.264 ≤1280px + AAC) - using stream copy`
        );
        await new Promise((resolve, reject) => {
          ffmpeg(inputPath)
            .outputOptions([
              '-c:v copy', // Copy video stream without re-encoding
              '-c:a copy', // Copy audio stream without re-encoding
              '-movflags +faststart', // Move moov atom to front for fast web playback
            ])
            .output(outputPath)
            .on('end', () => {
              console.log(`Video stream copy completed: ${outputPath}`);
              resolve();
            })
            .on('error', (err) => {
              console.error(`Video stream copy failed: ${err.message}`);
              reject(err);
            })
            .run();
        });
      } else {
        console.log(`Video needs transcoding - using optimized H.264 encode`);
        await new Promise((resolve, reject) => {
          ffmpeg(inputPath)
            .outputOptions([
              '-c:v libx264',
              '-crf 23',
              '-preset veryfast', // Much faster than 'medium' with minimal quality loss
              '-threads 0', // Use all available CPU threads
              '-c:a aac',
              '-b:a 128k',
              '-movflags +faststart',
              '-vf scale=1280:-2',
            ])
            .output(outputPath)
            .on('end', () => {
              console.log(`Video transcoding completed: ${outputPath}`);
              resolve();
            })
            .on('error', (err) => {
              console.error(`Video transcoding failed: ${err.message}`);
              reject(err);
            })
            .run();
        });
      }

      // Extract memorial ID and filename from S3 key
      const keyParts = key.split('/');
      const memorialId = keyParts[1]; // keyParts: ['memorials', 'uuid', 'media', 'filename']
      const filename = keyParts[keyParts.length - 1];
      console.log(
        `Extracted memorial ID: ${memorialId}, filename: ${filename}`
      );

      // Create S3 keys for processed outputs
      const processedKey = `memorials/${memorialId}/processed/${filename}`;
      const thumbnailKey = `memorials/${memorialId}/thumbnails/${filename.replace(
        /\.(mp4|mov)$/i,
        '.jpg'
      )}`;

      // Upload processed files to S3
      console.log(`Uploading processed files to S3...`);
      console.log(`  Processed video: ${processedKey}`);
      console.log(`  Thumbnail: ${thumbnailKey}`);

      await Promise.all([
        s3Client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: processedKey,
            Body: createReadStream(outputPath),
            ContentType: 'video/mp4',
          })
        ),
        s3Client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: thumbnailKey,
            Body: createReadStream(thumbnailPath),
            ContentType: 'image/jpeg',
          })
        ),
      ]);
      console.log(`Successfully uploaded processed files to S3`);

      // Find DynamoDB record matching this S3 key
      console.log(`Querying DynamoDB for record with s3Key: ${key}`);
      const queryResult = await ddbClient.send(
        new QueryCommand({
          TableName: process.env.DYNAMO_TABLE_NAME || 'Media',
          KeyConditionExpression: 'memorialId = :memorialId',
          FilterExpression: 's3Key = :s3Key',
          ExpressionAttributeValues: {
            ':memorialId': memorialId,
            ':s3Key': key,
          },
        })
      );

      if (!queryResult.Items || queryResult.Items.length === 0) {
        console.error(`No DynamoDB record found for s3Key: ${key}`);
        continue;
      }

      const mediaRecord = queryResult.Items[0];
      const mediaId = mediaRecord.mediaId;
      console.log(`Found DynamoDB record: ${memorialId}/${mediaId}`);

      // Update DynamoDB record with processing results
      console.log(`Updating DynamoDB record with processing results...`);
      await ddbClient.send(
        new UpdateCommand({
          TableName: process.env.DYNAMO_TABLE_NAME || 'Media',
          Key: {
            memorialId: memorialId,
            mediaId: mediaId,
          },
          UpdateExpression:
            'SET processingStatus = :status, #width = :width, #height = :height, #duration = :duration, thumbnailKey = :thumb, processedKey = :proc',
          ExpressionAttributeNames: {
            '#width': 'width',
            '#height': 'height',
            '#duration': 'duration',
          },
          ExpressionAttributeValues: {
            ':status': 'completed',
            ':width': metadata.width,
            ':height': metadata.height,
            ':duration': metadata.duration,
            ':thumb': thumbnailKey,
            ':proc': processedKey,
          },
        })
      );

      console.log(`✅ Successfully processed video: ${key}`);
      console.log(`   Thumbnail: ${thumbnailKey}`);
      console.log(`   Processed: ${processedKey}`);
    } catch (error) {
      console.error(`❌ Error processing ${key}:`, error.message);

      // Attempt to update DynamoDB status to 'failed' if we can identify the record
      try {
        const keyParts = key.split('/');
        const memorialId = keyParts[0];

        const queryResult = await ddbClient.send(
          new QueryCommand({
            TableName: process.env.DYNAMO_TABLE_NAME || 'Media',
            KeyConditionExpression: 'memorialId = :memorialId',
            FilterExpression: 's3Key = :s3Key',
            ExpressionAttributeValues: {
              ':memorialId': memorialId,
              ':s3Key': key,
            },
          })
        );

        if (queryResult.Items && queryResult.Items.length > 0) {
          const mediaRecord = queryResult.Items[0];
          await ddbClient.send(
            new UpdateCommand({
              TableName: process.env.DYNAMO_TABLE_NAME || 'Media',
              Key: {
                memorialId: memorialId,
                mediaId: mediaRecord.mediaId,
              },
              UpdateExpression: 'SET processingStatus = :status',
              ExpressionAttributeValues: {
                ':status': 'failed',
              },
            })
          );
          console.log(`Updated DynamoDB record to failed status for: ${key}`);
        }
      } catch (dbError) {
        console.error(
          `Failed to update DynamoDB status to failed: ${dbError.message}`
        );
      }

      // Continue to next record instead of stopping the entire batch
      continue;
    }
  }

  console.log(`🎬 Video processing batch completed`);
  return { statusCode: 200, body: 'Processing complete' };
};
