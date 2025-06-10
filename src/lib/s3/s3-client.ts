import {
  S3Client,
  GetObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
  GetObjectTaggingCommand,
  PutObjectTaggingCommand,
} from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { MediaType, MediaMetadata, FILE_SIZE_LIMITS } from './types';
import { PaginationParams, MediaListResponse } from './types';

export class S3MediaStorage {
  private s3Client: S3Client;
  private bucket: string;
  private region: string;

  constructor() {
    this.region = process.env.AWS_REGION || 'us-east-1';
    this.bucket = process.env.S3_BUCKET_NAME || '';

    this.s3Client = new S3Client({
      region: this.region,
    });
  }

  private generateKey(
    memorialId: string,
    userId: string,
    mediaType: MediaType,
    filename: string
  ): string {
    // Format: memorials/{memorialId}/users/{userId}/{mediaType}/{timestamp}-{filename}
    const timestamp = Date.now();
    return `memorials/${memorialId}/users/${userId}/${mediaType}/${timestamp}-${filename}`;
  }

  private generateProcessedKey(originalKey: string): string {
    return `processed/${originalKey}`;
  }

  private generateThumbnailKey(originalKey: string): string {
    return `thumbnails/${originalKey}`;
  }

  async getSignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      return await getSignedUrl(this.s3Client, command, { expiresIn });
    } catch (error) {
      console.error(`Error generating signed URL for key ${key}:`, error);
      throw error;
    }
  }

  async createUploadPresignedPost(
    memorialId: string,
    userId: string,
    mediaType: MediaType,
    filename: string,
    contentType: string
  ) {
    const key = this.generateKey(memorialId, userId, mediaType, filename);

    const { url, fields } = await createPresignedPost(this.s3Client, {
      Bucket: this.bucket,
      Key: key,
      Fields: {
        'Content-Type': contentType,
      },
      Conditions: [
        ['content-length-range', 0, FILE_SIZE_LIMITS[mediaType]],
        ['eq', '$Content-Type', contentType],
      ],
      Expires: 3600, // 1 hour
    });

    return {
      url,
      fields,
      key,
    };
  }

  async listMediaForMemorial(
    memorialId: string,
    params: PaginationParams
  ): Promise<MediaListResponse> {
    const command = new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: `memorials/${memorialId}/`,
      MaxKeys: params.limit,
      ContinuationToken: params.cursor,
    });

    const response = await this.s3Client.send(command);

    const items = await Promise.all(
      (response.Contents || []).map(async (object) => {
        // Fetch metadata from object tags or DynamoDB
        const metadata = await this.getObjectMetadata(object.Key!);
        return metadata;
      })
    );

    return {
      items,
      nextCursor: response.NextContinuationToken,
    };
  }

  private async getObjectMetadata(key: string): Promise<MediaMetadata> {
    try {
      // Get object metadata using HeadObject
      const headCommand = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      const headResponse = await this.s3Client.send(headCommand);

      // Get object tags
      const tagsCommand = new GetObjectTaggingCommand({
        Bucket: this.bucket,
        Key: key,
      });
      const tagsResponse = await this.s3Client.send(tagsCommand);

      // Convert tags array to object
      const tags = Object.fromEntries(
        tagsResponse.TagSet?.map((tag) => [tag.Key, tag.Value]) || []
      );

      // Parse key to extract metadata
      const [, memorialId, , userId, mediaType] = key.split('/');
      const filename = key.split('/').pop() || '';
      const timestamp = filename.split('-')[0];

      return {
        memorialId,
        userId,
        uploadedAt: new Date(parseInt(timestamp)).toISOString(),
        mediaType: mediaType as MediaType,
        originalFilename: filename.substring(timestamp.length + 1),
        fileSize: headResponse.ContentLength || 0,
        mimeType: headResponse.ContentType || '',
        processingStatus:
          (tags.processingStatus as MediaMetadata['processingStatus']) ||
          'completed',
        width: parseInt(tags.width || '0') || undefined,
        height: parseInt(tags.height || '0') || undefined,
        duration: parseFloat(tags.duration || '0') || undefined,
      };
    } catch (error) {
      console.error(`Error fetching metadata for ${key}:`, error);
      throw error;
    }
  }

  async listMediaForUser(
    memorialId: string,
    userId: string,
    params: PaginationParams
  ): Promise<MediaListResponse> {
    const command = new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: `memorials/${memorialId}/users/${userId}/`,
      MaxKeys: params.limit,
      ContinuationToken: params.cursor,
    });

    const response = await this.s3Client.send(command);

    const items = await Promise.all(
      (response.Contents || []).map(async (object) => {
        const metadata = await this.getObjectMetadata(object.Key!);
        return metadata;
      })
    );

    return {
      items,
      nextCursor: response.NextContinuationToken,
    };
  }

  async searchMedia(
    memorialId: string,
    searchParams: {
      mediaType?: MediaType;
      startDate?: Date;
      endDate?: Date;
      userId?: string;
    },
    paginationParams: PaginationParams
  ): Promise<MediaListResponse> {
    // First, list all objects for the memorial
    const command = new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: `memorials/${memorialId}/`,
      MaxKeys: paginationParams.limit,
      ContinuationToken: paginationParams.cursor,
    });

    const response = await this.s3Client.send(command);

    // Get metadata for all objects and filter based on search params
    const items = (
      await Promise.all(
        (response.Contents || []).map(async (object) => {
          try {
            return await this.getObjectMetadata(object.Key!);
          } catch (error) {
            console.error(`Error fetching metadata for ${object.Key}:`, error);
            return null;
          }
        })
      )
    ).filter((metadata): metadata is MediaMetadata => {
      if (!metadata) return false;

      // Apply filters
      if (
        searchParams.mediaType &&
        metadata.mediaType !== searchParams.mediaType
      ) {
        return false;
      }
      if (searchParams.userId && metadata.userId !== searchParams.userId) {
        return false;
      }
      if (
        searchParams.startDate &&
        new Date(metadata.uploadedAt) < searchParams.startDate
      ) {
        return false;
      }
      if (
        searchParams.endDate &&
        new Date(metadata.uploadedAt) > searchParams.endDate
      ) {
        return false;
      }

      return true;
    });

    return {
      items,
      nextCursor: response.NextContinuationToken,
    };
  }

  // Add method to update metadata
  async updateMetadata(
    key: string,
    metadata: Partial<MediaMetadata>
  ): Promise<void> {
    const tags = Object.entries(metadata).map(([Key, Value]) => ({
      Key,
      Value: String(Value),
    }));

    await this.s3Client.send(
      new PutObjectTaggingCommand({
        Bucket: this.bucket,
        Key: key,
        Tagging: { TagSet: tags },
      })
    );
  }

  async getPresignedUrl(key: string): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      // Generate a presigned URL that expires in 1 hour
      // Using a longer expiry time to reduce the chance of 403 errors
      return await getSignedUrl(this.s3Client, command, { expiresIn: 7200 }); // 2 hours
    } catch (error) {
      console.error(`Error generating presigned URL for key ${key}:`, error);
      throw error;
    }
  }

  async createMemorialPhotoUpload(
    memorialId: string,
    userId: string,
    filename: string,
    contentType: string,
    isMainPhoto: boolean = true,
    coverIndex?: number
  ) {
    // Generate a key specific to memorial photos
    let key;
    if (isMainPhoto) {
      key = `memorials/${memorialId}/profile/main-${Date.now()}.${filename
        .split('.')
        .pop()}`;
    } else {
      key = `memorials/${memorialId}/covers/cover-${coverIndex}-${Date.now()}.${filename
        .split('.')
        .pop()}`;
    }

    const { url, fields } = await createPresignedPost(this.s3Client, {
      Bucket: this.bucket,
      Key: key,
      Fields: {
        'Content-Type': contentType,
      },
      Conditions: [
        ['content-length-range', 0, FILE_SIZE_LIMITS.image], // Using image size limit
        ['eq', '$Content-Type', contentType],
      ],
      Expires: 3600, // 1 hour
    });

    return {
      url,
      fields,
      key,
    };
  }

  async getMemorialPhotos(
    memorialId: string
  ): Promise<{ mainPhoto?: string; coverPhotos: string[] }> {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: `memorials/${memorialId}/`,
      });

      const response = await this.s3Client.send(command);

      let mainPhoto: string | undefined;
      const coverPhotos: string[] = [];

      // Process the files and organize them
      for (const obj of response.Contents || []) {
        const key = obj.Key!;

        if (key.includes('/profile/main-')) {
          // Get signed URL for main photo with longer expiry
          mainPhoto = await this.getSignedDownloadUrl(key, 7200); // 2 hours
        } else if (key.includes('/covers/cover-')) {
          // Get signed URLs for cover photos and sort them by index
          const signedUrl = await this.getSignedDownloadUrl(key, 7200); // 2 hours
          coverPhotos.push(signedUrl);
        }
      }

      // Sort cover photos by index (extracted from the filename)
      coverPhotos.sort((a, b) => {
        const indexA = parseInt(a.split('cover-')[1].split('-')[0], 10);
        const indexB = parseInt(b.split('cover-')[1].split('-')[0], 10);
        return indexA - indexB;
      });

      return {
        mainPhoto,
        coverPhotos,
      };
    } catch (error) {
      console.error(`Error fetching memorial photos for ${memorialId}:`, error);
      throw error;
    }
  }

  /**
   * TODO: CloudFront Migration - Replace this method
   *
   * This method will be replaced when migrating to CloudFront:
   *
   * getPublicUrl(key: string): string {
   *   if (process.env.CLOUDFRONT_DOMAIN) {
   *     return `https://${process.env.CLOUDFRONT_DOMAIN}/${key}`;
   *   }
   *   // Fallback for development
   *   return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
   * }
   *
   * For private content, use CloudFront signed URLs:
   * getSignedCloudFrontUrl(key: string, expiresIn: number): string {
   *   // Implementation using CloudFront SDK
   * }
   */
  getPublicUrl(key: string): string {
    // TODO: Remove this method after CloudFront migration
    // For now, return the direct S3 URL (this won't work for private buckets)
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  /**
   * TEMPORARY: Get object directly from S3
   * This is a workaround for presigned URL permission issues
   * TODO: Remove this when S3 bucket policy is fixed for presigned URLs
   */
  async getObjectDirect(key: string) {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    return await this.s3Client.send(command);
  }
}
