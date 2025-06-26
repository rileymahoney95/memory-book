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
import { mediaLogger, logError } from '@/lib/logger';

export class S3MediaStorage {
  private s3Client: S3Client;
  private bucket: string;
  private region: string;

  constructor() {
    this.region = process.env.AWS_REGION || 'us-east-1';
    this.bucket = process.env.S3_BUCKET_NAME || '';

    this.s3Client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
    });
  }

  private generateKey(
    memorialId: string,
    userId: string,
    mediaType: MediaType,
    filename: string,
    uuid?: string
  ): string {
    // Format: memorials/{memorialId}/media/{uuid}-{filename}
    const mediaUuid = uuid || crypto.randomUUID();
    return `memorials/${memorialId}/media/${mediaUuid}-${filename}`;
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
      logError(error as Error, {
        action: 's3_signed_url_failed',
        key,
        bucket: this.bucket,
        expiresIn,
      });
      mediaLogger.error(
        {
          action: 's3_signed_url_error',
          key,
          bucket: this.bucket,
          err: error,
        },
        `Error generating signed URL for key ${key}`
      );
      throw error;
    }
  }

  async createUploadPresignedPost(
    memorialId: string,
    userId: string,
    mediaType: MediaType,
    filename: string,
    contentType: string,
    uuid?: string
  ) {
    const key = this.generateKey(memorialId, userId, mediaType, filename, uuid);

    mediaLogger.debug(
      {
        action: 's3_presigned_post_create',
        memorialId,
        userId,
        mediaType,
        filename: filename.substring(0, 50), // Truncate for logging
        contentType,
        s3Key: key,
      },
      'Creating presigned POST for S3 upload'
    );

    try {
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

      mediaLogger.debug(
        {
          action: 's3_presigned_post_success',
          memorialId,
          userId,
          mediaType,
          s3Key: key,
        },
        'Presigned POST created successfully'
      );

      return {
        url,
        fields,
        key,
      };
    } catch (error) {
      logError(error as Error, {
        action: 's3_presigned_post_failed',
        memorialId,
        userId,
        mediaType,
        contentType,
        key,
      });
      throw error;
    }
  }

  async listMediaForMemorial(
    memorialId: string,
    params: PaginationParams
  ): Promise<MediaListResponse> {
    mediaLogger.info(
      {
        action: 's3_list_media',
        memorialId,
        limit: params.limit,
        hasCursor: !!params.cursor,
      },
      'Listing media for memorial'
    );

    try {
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

      mediaLogger.info(
        {
          action: 's3_list_media_success',
          memorialId,
          itemCount: items.length,
          hasNextCursor: !!response.NextContinuationToken,
        },
        `Listed ${items.length} media items for memorial`
      );

      return {
        items,
        nextCursor: response.NextContinuationToken,
      };
    } catch (error) {
      logError(error as Error, {
        action: 's3_list_media_failed',
        memorialId,
        limit: params.limit,
      });
      throw error;
    }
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
      logError(error as Error, {
        action: 's3_metadata_fetch_failed',
        key,
        bucket: this.bucket,
      });
      mediaLogger.error(
        {
          action: 's3_metadata_error',
          key,
          err: error,
        },
        `Error fetching metadata for ${key}`
      );
      throw error;
    }
  }

  async listMediaForUser(
    memorialId: string,
    userId: string,
    params: PaginationParams
  ): Promise<MediaListResponse> {
    mediaLogger.info(
      {
        action: 's3_list_user_media',
        memorialId,
        userId,
        limit: params.limit,
      },
      'Listing media for user'
    );

    try {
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
    } catch (error) {
      logError(error as Error, {
        action: 's3_list_user_media_failed',
        memorialId,
        userId,
      });
      throw error;
    }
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
    mediaLogger.info(
      {
        action: 's3_search_media',
        memorialId,
        searchParams: {
          hasMediaType: !!searchParams.mediaType,
          hasDateRange: !!(searchParams.startDate || searchParams.endDate),
          hasUserId: !!searchParams.userId,
        },
        limit: paginationParams.limit,
      },
      'Searching media with filters'
    );

    try {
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
              mediaLogger.warn(
                {
                  action: 's3_metadata_skip',
                  key: object.Key,
                  err: error,
                },
                `Skipping object with metadata error: ${object.Key}`
              );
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

      mediaLogger.info(
        {
          action: 's3_search_media_success',
          memorialId,
          resultCount: items.length,
          scannedCount: response.Contents?.length || 0,
        },
        `Media search completed: ${items.length} results`
      );

      return {
        items,
        nextCursor: response.NextContinuationToken,
      };
    } catch (error) {
      logError(error as Error, {
        action: 's3_search_media_failed',
        memorialId,
        searchParams,
      });
      throw error;
    }
  }

  // Add method to update metadata
  async updateMetadata(
    key: string,
    metadata: Partial<MediaMetadata>
  ): Promise<void> {
    mediaLogger.info(
      {
        action: 's3_update_metadata',
        key,
        updateFields: Object.keys(metadata),
      },
      'Updating S3 object metadata'
    );

    try {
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

      mediaLogger.info(
        {
          action: 's3_update_metadata_success',
          key,
          updatedFields: Object.keys(metadata),
        },
        'S3 metadata updated successfully'
      );
    } catch (error) {
      logError(error as Error, {
        action: 's3_update_metadata_failed',
        key,
        metadata,
      });
      throw error;
    }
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
      logError(error as Error, {
        action: 's3_presigned_url_failed',
        key,
        bucket: this.bucket,
      });
      mediaLogger.error(
        {
          action: 's3_presigned_url_error',
          key,
          err: error,
        },
        `Error generating presigned URL for key ${key}`
      );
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

    mediaLogger.info(
      {
        action: 's3_memorial_photo_upload',
        memorialId,
        userId,
        isMainPhoto,
        coverIndex,
        contentType,
        s3Key: key,
      },
      'Creating memorial photo upload URL'
    );

    try {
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

      mediaLogger.info(
        {
          action: 's3_memorial_photo_upload_success',
          memorialId,
          isMainPhoto,
          s3Key: key,
        },
        'Memorial photo upload URL created'
      );

      return {
        url,
        fields,
        key,
      };
    } catch (error) {
      logError(error as Error, {
        action: 's3_memorial_photo_upload_failed',
        memorialId,
        userId,
        isMainPhoto,
        contentType,
      });
      throw error;
    }
  }

  async getMemorialPhotos(
    memorialId: string
  ): Promise<{ mainPhoto?: string; coverPhotos: string[] }> {
    mediaLogger.info(
      {
        action: 's3_get_memorial_photos',
        memorialId,
      },
      'Fetching memorial photos'
    );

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

      mediaLogger.info(
        {
          action: 's3_get_memorial_photos_success',
          memorialId,
          hasMainPhoto: !!mainPhoto,
          coverPhotosCount: coverPhotos.length,
        },
        `Retrieved memorial photos: main=${!!mainPhoto}, covers=${
          coverPhotos.length
        }`
      );

      return {
        mainPhoto,
        coverPhotos,
      };
    } catch (error) {
      logError(error as Error, {
        action: 's3_get_memorial_photos_failed',
        memorialId,
      });
      mediaLogger.error(
        {
          action: 's3_memorial_photos_error',
          memorialId,
          err: error,
        },
        `Error fetching memorial photos for ${memorialId}`
      );
      throw error;
    }
  }

  /**
   * DEPRECATED: Legacy direct S3 URL method
   * Use getCloudFrontUrl() instead for better performance and caching
   */
  getPublicUrl(key: string): string {
    // Legacy method - kept for backward compatibility
    // Use getCloudFrontUrl() for new implementations
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  /**
   * CloudFront URL Generation Methods
   * These replace direct S3 URLs with CloudFront distribution URLs
   */

  /**
   * Get CloudFront URL for public media content
   * Replaces direct S3 URLs and presigned URLs for public content
   */
  getCloudFrontUrl(key: string): string {
    const cloudFrontDomain = process.env.CLOUDFRONT_DOMAIN;

    if (cloudFrontDomain) {
      return `https://${cloudFrontDomain}/${key}`;
    }

    // Fallback to direct S3 URL for development
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  /**
   * Get CloudFront URL with cache busting for updated content
   * Use this when content might have been updated
   */
  getCloudFrontUrlWithCacheBust(key: string, version?: string): string {
    const cloudFrontDomain = process.env.CLOUDFRONT_DOMAIN;
    const cacheBuster = version || Date.now().toString();

    if (cloudFrontDomain) {
      return `https://${cloudFrontDomain}/${key}?v=${cacheBuster}`;
    }

    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}?v=${cacheBuster}`;
  }

  /**
   * Check if CloudFront is configured and available
   */
  isCloudFrontAvailable(): boolean {
    return !!process.env.CLOUDFRONT_DOMAIN;
  }

  /**
   * TEMPORARY: Get object directly from S3
   * This is a workaround for presigned URL permission issues
   * TODO: Remove this when S3 bucket policy is fixed for presigned URLs
   */
  async getObjectDirect(key: string) {
    mediaLogger.info(
      {
        action: 's3_direct_object_get',
        key,
      },
      'Getting S3 object directly'
    );

    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      return await this.s3Client.send(command);
    } catch (error) {
      logError(error as Error, {
        action: 's3_direct_object_get_failed',
        key,
      });
      throw error;
    }
  }
}
