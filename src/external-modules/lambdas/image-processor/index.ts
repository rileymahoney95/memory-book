// import Sharp from 'sharp';
// import { S3Event } from 'aws-lambda';
// import {
//   S3Client,
//   GetObjectCommand,
//   PutObjectCommand,
// } from '@aws-sdk/client-s3';
// import { DynamoMediaMetadata } from '@/lib/dynamo/dynamo-client';

// const s3Client = new S3Client({});
// const dynamoClient = new DynamoMediaMetadata();

// const SIZES = {
//   thumbnail: { width: 150, height: 150 },
//   small: { width: 320, height: 320 },
//   medium: { width: 640, height: 640 },
//   large: { width: 1280, height: 1280 },
// };

// export const handler = async (event: S3Event) => {
//   for (const record of event.Records) {
//     const bucket = record.s3.bucket.name;
//     const key = decodeURIComponent(record.s3.object.key);

//     if (!key.includes('/image/') || key.startsWith('processed/')) {
//       continue;
//     }

//     try {
//       const { Body } = await s3Client.send(
//         new GetObjectCommand({
//           Bucket: bucket,
//           Key: key,
//         })
//       );

//       const imageBuffer = await streamToBuffer(Body as NodeJS.ReadableStream);
//       const metadata = await Sharp(imageBuffer).metadata();

//       // Generate different sizes
//       const versions = await Promise.all(
//         Object.entries(SIZES).map(async ([size, dimensions]) => {
//           const processed = await Sharp(imageBuffer)
//             .resize(dimensions.width, dimensions.height, {
//               fit: size === 'thumbnail' ? 'cover' : 'inside',
//               withoutEnlargement: true,
//             })
//             .jpeg({ quality: 80 })
//             .toBuffer();

//           const versionKey = `${size}/${key}`;
//           await s3Client.send(
//             new PutObjectCommand({
//               Bucket: bucket,
//               Key: versionKey,
//               Body: processed,
//               ContentType: 'image/jpeg',
//             })
//           );

//           return versionKey;
//         })
//       );

//       // Update DynamoDB
//       const [, memorialId, , , filename] = key.split('/');
//       await dynamoClient.updateProcessingStatus(
//         memorialId,
//         `MEDIA#${Date.now()}#${filename}`,
//         'completed',
//         {
//           width: metadata.width,
//           height: metadata.height,
//           thumbnailKey: versions[0], // thumbnail version
//           processedKey: versions[3], // large version
//         }
//       );
//     } catch (error) {
//       console.error(`Error processing ${key}:`, error);
//       throw error;
//     }
//   }
// };

// async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
//   const chunks: Buffer[] = [];
//   return new Promise((resolve, reject) => {
//     stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
//     stream.on('error', (err) => reject(err));
//     stream.on('end', () => resolve(Buffer.concat(chunks)));
//   });
// }
