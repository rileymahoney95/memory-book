// import { S3Event } from 'aws-lambda';
// import {
//   S3Client,
//   GetObjectCommand,
//   PutObjectCommand,
// } from '@aws-sdk/client-s3';
// import { DynamoMediaClient } from '@/lib/dynamo/dynamo-client';
// import ffmpeg from 'fluent-ffmpeg';
// import { createWriteStream } from 'fs';
// import { join } from 'path';

// const s3Client = new S3Client({});
// const dynamoClient = new DynamoMediaClient();

// export const handler = async (event: S3Event) => {
//   for (const record of event.Records) {
//     const bucket = record.s3.bucket.name;
//     const key = decodeURIComponent(record.s3.object.key);

//     // Skip if not a video or already processed
//     if (!key.includes('/video/') || key.startsWith('processed/')) {
//       continue;
//     }

//     const workdir = '/tmp';
//     const inputPath = join(workdir, 'input.mp4');
//     const thumbnailPath = join(workdir, 'thumbnail.jpg');
//     const outputPath = join(workdir, 'processed.mp4');

//     try {
//       // Download video from S3
//       const { Body } = await s3Client.send(
//         new GetObjectCommand({
//           Bucket: bucket,
//           Key: key,
//         })
//       );

//       // Save to temp file
//       const writeStream = createWriteStream(inputPath);
//       await new Promise((resolve, reject) => {
//         // @ts-ignore
//         Body.pipe(writeStream).on('finish', resolve).on('error', reject);
//       });

//       // Generate thumbnail
//       await new Promise((resolve, reject) => {
//         ffmpeg(inputPath)
//           .screenshots({
//             timestamps: ['00:00:01'],
//             filename: 'thumbnail.jpg',
//             folder: workdir,
//             size: '320x240',
//           })
//           .on('end', resolve)
//           .on('error', reject);
//       });

//       // Process video
//       await new Promise((resolve, reject) => {
//         ffmpeg(inputPath)
//           .outputOptions([
//             '-c:v libx264',
//             '-crf 23',
//             '-preset medium',
//             '-c:a aac',
//             '-b:a 128k',
//             '-movflags +faststart',
//             '-vf scale=1280:-2',
//           ])
//           .output(outputPath)
//           .on('end', resolve)
//           .on('error', reject);
//       });

//       // Upload processed files
//       await Promise.all([
//         s3Client.send(
//           new PutObjectCommand({
//             Bucket: bucket,
//             Key: `processed/${key}`,
//             Body: require('fs').createReadStream(outputPath),
//             ContentType: 'video/mp4',
//           })
//         ),
//         s3Client.send(
//           new PutObjectCommand({
//             Bucket: bucket,
//             Key: `thumbnails/${key.replace('.mp4', '.jpg')}`,
//             Body: require('fs').createReadStream(thumbnailPath),
//             ContentType: 'image/jpeg',
//           })
//         ),
//       ]);

//       // Extract metadata
//       const metadata = await new Promise<{
//         width: number;
//         height: number;
//         duration: number;
//       }>((resolve, reject) => {
//         ffmpeg.ffprobe(inputPath, (err: any, metadata: any) => {
//           if (err) reject(err);
//           const { width, height } = metadata.streams[0];
//           const duration = metadata.format.duration || 0;
//           resolve({ width, height, duration });
//         });
//       });

//       // Update DynamoDB
//       const [, memorialId, , , filename] = key.split('/');
//       const mediaId = `MEDIA#${Date.now()}#${filename}`;

//       await dynamoClient.updateProcessingStatus(
//         memorialId,
//         mediaId,
//         'completed',
//         {
//           width: metadata.width,
//           height: metadata.height,
//           duration: metadata.duration,
//           thumbnailKey: `thumbnails/${key.replace('.mp4', '.jpg')}`,
//           processedKey: `processed/${key}`,
//         }
//       );
//     } catch (error) {
//       console.error(`Error processing ${key}:`, error);
//       throw error;
//     }
//   }
// };
