const {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} = require('@aws-sdk/client-s3');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  UpdateCommand,
} = require('@aws-sdk/lib-dynamodb');
const ffmpeg = require('fluent-ffmpeg');
const { createWriteStream, createReadStream } = require('fs');
const { join } = require('path');

const s3Client = new S3Client({});
const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

exports.handler = async (event) => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key);

    if (!key.includes('/video/') || key.startsWith('processed/')) {
      continue;
    }

    const workdir = '/tmp';
    const inputPath = join(workdir, 'input.mp4');
    const thumbnailPath = join(workdir, 'thumbnail.jpg');
    const outputPath = join(workdir, 'processed.mp4');

    try {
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

      await new Promise((resolve, reject) => {
        ffmpeg(inputPath)
          .screenshots({
            timestamps: ['00:00:01'],
            filename: 'thumbnail.jpg',
            folder: workdir,
            size: '320x240',
          })
          .on('end', resolve)
          .on('error', reject);
      });

      await new Promise((resolve, reject) => {
        ffmpeg(inputPath)
          .outputOptions([
            '-c:v libx264',
            '-crf 23',
            '-preset medium',
            '-c:a aac',
            '-b:a 128k',
            '-movflags +faststart',
            '-vf scale=1280:-2',
          ])
          .output(outputPath)
          .on('end', resolve)
          .on('error', reject);
      });

      await Promise.all([
        s3Client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: `processed/${key}`,
            Body: createReadStream(outputPath),
            ContentType: 'video/mp4',
          })
        ),
        s3Client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: `thumbnails/${key.replace('.mp4', '.jpg')}`,
            Body: createReadStream(thumbnailPath),
            ContentType: 'image/jpeg',
          })
        ),
      ]);

      const metadata = await new Promise((resolve, reject) => {
        ffmpeg.ffprobe(inputPath, (err, metadata) => {
          if (err) reject(err);
          const { width, height } = metadata.streams[0];
          const duration = metadata.format.duration || 0;
          resolve({ width, height, duration });
        });
      });

      const [, memorialId, , , filename] = key.split('/');
      await ddbClient.send(
        new UpdateCommand({
          TableName: process.env.DYNAMO_TABLE_NAME,
          Key: {
            PK: `MEMORIAL#${memorialId}`,
            SK: `MEDIA#${Date.now()}#${filename}`,
          },
          UpdateExpression:
            'SET processingStatus = :status, width = :width, height = :height, duration = :duration, thumbnailKey = :thumb, processedKey = :proc',
          ExpressionAttributeValues: {
            ':status': 'completed',
            ':width': metadata.width,
            ':height': metadata.height,
            ':duration': metadata.duration,
            ':thumb': `thumbnails/${key.replace('.mp4', '.jpg')}`,
            ':proc': `processed/${key}`,
          },
        })
      );
    } catch (error) {
      console.error(`Error processing ${key}:`, error);
      throw error;
    }
  }
};
