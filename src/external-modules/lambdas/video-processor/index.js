// const {
//   S3Client,
//   GetObjectCommand,
//   PutObjectCommand,
//   HeadObjectCommand,
// } = require('@aws-sdk/client-s3');
// const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
// const {
//   DynamoDBDocumentClient,
//   UpdateCommand,
//   QueryCommand,
// } = require('@aws-sdk/lib-dynamodb');
// const ffmpeg = require('fluent-ffmpeg');
// const { createWriteStream, createReadStream } = require('fs');
// const { join } = require('path');

// const s3Client = new S3Client({});
// const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// exports.handler = async (event) => {
//   for (const record of event.Records) {
//     const bucket = record.s3.bucket.name;
//     const key = decodeURIComponent(record.s3.object.key);

//     if (!key.includes('/video/') || key.startsWith('processed/')) {
//       continue;
//     }

//     // Accept both .mp4 and .mov files
//     if (
//       !key.toLowerCase().endsWith('.mp4') &&
//       !key.toLowerCase().endsWith('.mov')
//     ) {
//       console.log(`Skipping non-video file: ${key}`);
//       continue;
//     }

//     const workdir = '/tmp';
//     const inputPath = join(workdir, 'input.mp4');
//     const thumbnailPath = join(workdir, 'thumbnail.jpg');
//     const outputPath = join(workdir, 'processed.mp4');

//     try {
//       // Try to get the object's metadata to check if it exists
//       try {
//         await s3Client.send(
//           new HeadObjectCommand({
//             Bucket: bucket,
//             Key: key,
//           })
//         );
//       } catch (error) {
//         console.error(`Object ${key} not found in bucket ${bucket}`, error);
//         continue; // Skip this record
//       }

//       const { Body } = await s3Client.send(
//         new GetObjectCommand({
//           Bucket: bucket,
//           Key: key,
//         })
//       );

//       const writeStream = createWriteStream(inputPath);
//       await new Promise((resolve, reject) => {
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

//       // Extract memorial ID correctly from the key
//       // The key format should be like: memorialId/video/filename.mp4
//       const keyParts = key.split('/');
//       const memorialId = keyParts[0];
//       const filename = keyParts[keyParts.length - 1];

//       // Create properly structured paths for processed video and thumbnail
//       const processedKey = `${memorialId}/processed/${filename}`;
//       const thumbnailKey = `${memorialId}/thumbnails/${filename.replace(
//         '.mp4',
//         '.jpg'
//       )}`;

//       // Upload processed files to S3
//       await Promise.all([
//         s3Client.send(
//           new PutObjectCommand({
//             Bucket: bucket,
//             Key: processedKey,
//             Body: createReadStream(outputPath),
//             ContentType: 'video/mp4',
//           })
//         ),
//         s3Client.send(
//           new PutObjectCommand({
//             Bucket: bucket,
//             Key: thumbnailKey,
//             Body: createReadStream(thumbnailPath),
//             ContentType: 'image/jpeg',
//           })
//         ),
//       ]);

//       const metadata = await new Promise((resolve, reject) => {
//         ffmpeg.ffprobe(inputPath, (err, metadata) => {
//           if (err) reject(err);
//           const { width, height } = metadata.streams[0];
//           const duration = metadata.format.duration || 0;
//           resolve({ width, height, duration });
//         });
//       });

//       // Query DynamoDB to find the exact record that matches this S3 key
//       const queryResult = await ddbClient.send(
//         new QueryCommand({
//           TableName: process.env.DYNAMO_TABLE_NAME || 'Media',
//           KeyConditionExpression: 'memorialId = :memorialId',
//           FilterExpression: 's3Key = :s3Key',
//           ExpressionAttributeValues: {
//             ':memorialId': memorialId,
//             ':s3Key': key,
//           },
//         })
//       );

//       if (!queryResult.Items || queryResult.Items.length === 0) {
//         console.error(`No DB record found for media with s3Key: ${key}`);
//         continue;
//       }

//       // Get the mediaId from the matching record
//       const mediaRecord = queryResult.Items[0];
//       const mediaId = mediaRecord.mediaId;

//       // Now update the correct record with the thumbnail and processed video information
//       await ddbClient.send(
//         new UpdateCommand({
//           TableName: process.env.DYNAMO_TABLE_NAME || 'Media',
//           Key: {
//             memorialId: memorialId,
//             mediaId: mediaId,
//           },
//           UpdateExpression:
//             'SET processingStatus = :status, width = :width, height = :height, duration = :duration, thumbnailKey = :thumb, processedKey = :proc',
//           ExpressionAttributeValues: {
//             ':status': 'completed',
//             ':width': metadata.width,
//             ':height': metadata.height,
//             ':duration': metadata.duration,
//             ':thumb': thumbnailKey,
//             ':proc': processedKey,
//           },
//         })
//       );

//       console.log(`Successfully processed video: ${key}`);
//     } catch (error) {
//       console.error(`Error processing ${key}:`, error);
//       // Continue to next record instead of stopping the entire batch
//       continue;
//     }
//   }

//   return { statusCode: 200, body: 'Processing complete' };
// };
