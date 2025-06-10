// const Sharp = require('sharp');
// const {
//   S3Client,
//   GetObjectCommand,
//   PutObjectCommand,
// } = require('@aws-sdk/client-s3');
// const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
// const {
//   DynamoDBDocumentClient,
//   UpdateCommand,
// } = require('@aws-sdk/lib-dynamodb');

// const s3Client = new S3Client({});
// const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// const SIZES = {
//   thumbnail: { width: 150, height: 150 },
//   small: { width: 320, height: 320 },
//   medium: { width: 640, height: 640 },
//   large: { width: 1280, height: 1280 },
// };

// exports.handler = async (event) => {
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

//       const imageBuffer = await streamToBuffer(Body);
//       const metadata = await Sharp(imageBuffer).metadata();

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

//       const [, memorialId, , , filename] = key.split('/');
//       await ddbClient.send(
//         new UpdateCommand({
//           TableName: process.env.DYNAMO_TABLE_NAME,
//           Key: {
//             PK: `MEMORIAL#${memorialId}`,
//             SK: `MEDIA#${Date.now()}#${filename}`,
//           },
//           UpdateExpression:
//             'SET processingStatus = :status, width = :width, height = :height, thumbnailKey = :thumb, processedKey = :proc',
//           ExpressionAttributeValues: {
//             ':status': 'completed',
//             ':width': metadata.width,
//             ':height': metadata.height,
//             ':thumb': versions[0],
//             ':proc': versions[3],
//           },
//         })
//       );
//     } catch (error) {
//       console.error(`Error processing ${key}:`, error);
//       throw error;
//     }
//   }
// };

// async function streamToBuffer(stream) {
//   const chunks = [];
//   return new Promise((resolve, reject) => {
//     stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
//     stream.on('error', (err) => reject(err));
//     stream.on('end', () => resolve(Buffer.concat(chunks)));
//   });
// }
