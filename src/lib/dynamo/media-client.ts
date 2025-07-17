import {
  QueryCommand,
  GetCommand,
  DeleteCommand,
  PutCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { BaseDynamoClient } from './dynamo-client';
import { MediaRecord, EditHistoryEntry } from './types/media.record';
import {
  MediaRecordWithSocial,
  GetMediaWithSocialParams,
  GetMediaWithSocialResult,
} from './types/media-with-social';
import { CommentRecord } from './types/comment.record';
import { LikeRecord } from './types/like.record';
import { DynamoCommentsClient } from './comments-client';
import { DynamoLikesClient } from './likes-client';
import { 
  migrateMediaRecord, 
  needsMigration, 
  sanitizeLegacyRecord,
  validateMigratedRecord,
  CURRENT_MEDIA_SCHEMA_VERSION
} from './media-migration-utils';

// Interface for media update operations (updated to match validation schema)
export interface MediaUpdateInput {
  caption?: string;
  textContent?: string;
  contributorFirstName?: string;
  contributorLastName?: string;
  contributorRelationship?: string;
  contributorEmail?: string;
  contributorPhone?: string;
}

// EditHistoryEntry is now imported from types/media.record.ts

export class DynamoMediaClient extends BaseDynamoClient {
  private tableName: string;
  private commentsClient: DynamoCommentsClient;
  private likesClient: DynamoLikesClient;

  constructor() {
    super();
    this.tableName = process.env.DYNAMO_MEDIA_TABLE_NAME || 'Media';
    this.commentsClient = new DynamoCommentsClient();
    this.likesClient = new DynamoLikesClient();
  }

  async createMediaRecord(data: {
    memorialId: string;
    userId: string;
    filename: string;
    mediaType: string;
    contentType: string;
    fileSize: number;
    s3Key: string;
    caption?: string;
    contributorFirstName?: string;
    contributorLastName?: string;
    clientThumbnail?: {
      dataUrl: string;
      originalDimensions: {
        width: number;
        height: number;
      };
      thumbnailDimensions: {
        width: number;
        height: number;
      };
      duration: number;
    };
  }): Promise<MediaRecord> {
    const uuid = crypto.randomUUID();
    const now = new Date().toISOString();

    const record: MediaRecord = {
      memorialId: data.memorialId,
      mediaId: uuid, // DynamoDB sort key
      uuid, // Application identifier (same value as mediaId)
      status: 'public',
      s3Key: data.s3Key,
      contentType: data.contentType,
      mediaType: data.mediaType,
      fileSize: data.fileSize,
      originalFileName: data.filename,
      processingStatus: 'pending',
      uploadedByUserId: data.userId,
      createdAt: now,
      updatedAt: now,
      version: 1,
      ...(data.caption && { caption: data.caption }),
      ...(data.contributorFirstName && {
        contributorFirstName: data.contributorFirstName,
      }),
      ...(data.contributorLastName && {
        contributorLastName: data.contributorLastName,
      }),
      ...(data.clientThumbnail && {
        clientThumbnail: data.clientThumbnail,
      }),
    };

    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tableName,
          Item: record,
        })
      );
      return record;
    } catch (error) {
      console.error('DynamoDB Error:', error);
      throw error;
    }
  }

  async getMediaByMemorial(
    memorialId: string,
    limit = 20,
    lastEvaluatedKey?: Record<string, unknown>
  ) {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'memorialId = :memorialId',
        FilterExpression:
          'attribute_not_exists(deletedAt) AND #status <> :deletedStatus',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: {
          ':memorialId': memorialId,
          ':deletedStatus': 'deleted',
        },
        Limit: limit,
        ExclusiveStartKey: lastEvaluatedKey,
        ScanIndexForward: false,
      })
    );

    return {
      items: response.Items as MediaRecord[],
      lastKey: response.LastEvaluatedKey,
    };
  }

  async updateProcessingStatus(
    memorialId: string,
    uuid: string,
    status: MediaRecord['processingStatus'],
    metadata?: {
      width?: number;
      height?: number;
      duration?: number;
      thumbnailKey?: string;
      processedKey?: string;
    }
  ) {
    const updateExpressions = [
      'SET processingStatus = :status',
      'updatedAt = :updatedAt',
      '#version = #version + :incr',
    ];
    const expressionValues: Record<string, unknown> = {
      ':status': status,
      ':updatedAt': new Date().toISOString(),
      ':incr': 1,
    };

    const expressionNames: Record<string, string> = {
      '#version': 'version',
    };

    if (metadata) {
      Object.entries(metadata).forEach(([key, value]) => {
        if (value !== undefined) {
          updateExpressions.push(`#${key} = :${key}`);
          expressionValues[`:${key}`] = value;
          expressionNames[`#${key}`] = key;
        }
      });
    }

    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          memorialId,
          mediaId: uuid,
        },
        UpdateExpression: updateExpressions.join(', '),
        ExpressionAttributeValues: expressionValues,
        ExpressionAttributeNames: expressionNames,
      })
    );
  }

  async getMedia(
    memorialId: string,
    uuid: string
  ): Promise<MediaRecord | null> {
    const response = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
      })
    );

    if (!response.Item) {
      return null;
    }

    // Handle backward compatibility and migration
    let mediaRecord = response.Item as Partial<MediaRecord>;
    
    // Check if record needs migration
    if (needsMigration(mediaRecord)) {
      console.log('Migrating media record', { memorialId, uuid, currentSchema: mediaRecord.schemaVersion });
      
      // Sanitize and migrate the record
      const sanitized = sanitizeLegacyRecord(mediaRecord);
      mediaRecord = migrateMediaRecord(sanitized);
      
      // Validate the migrated record
      const validation = validateMigratedRecord(mediaRecord as MediaRecord);
      if (!validation.isValid) {
        console.error('Migration validation failed:', validation.errors, { memorialId, uuid });
        return null;
      }
      
      // Optionally: Update the record in DynamoDB with migrated version
      // This could be done asynchronously to avoid blocking the read operation
      this.updateSchemaVersionAsync(memorialId, uuid, mediaRecord as MediaRecord);
    }

    return mediaRecord as MediaRecord;
  }

  /**
   * Asynchronously update the schema version in DynamoDB
   * This is called after successful migration to persist the updated schema
   */
  private async updateSchemaVersionAsync(
    memorialId: string, 
    uuid: string, 
    migratedRecord: MediaRecord
  ): Promise<void> {
    try {
      // Update only the schema version and migration-related fields
      await this.client.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { memorialId, mediaId: uuid },
          UpdateExpression: `
            SET schemaVersion = :schemaVersion,
                editHistory = if_not_exists(editHistory, :emptyHistory),
                editCount = if_not_exists(editCount, :zero),
                contentVersions = if_not_exists(contentVersions, :emptyVersions),
                visibility = if_not_exists(visibility, :defaultVisibility),
                accessLevel = if_not_exists(accessLevel, :defaultAccess),
                moderationStatus = if_not_exists(moderationStatus, :defaultModeration),
                viewCount = if_not_exists(viewCount, :zero),
                downloadCount = if_not_exists(downloadCount, :zero),
                isSystemGenerated = if_not_exists(isSystemGenerated, :defaultSystemGenerated)
          `,
          ExpressionAttributeValues: {
            ':schemaVersion': CURRENT_MEDIA_SCHEMA_VERSION,
            ':emptyHistory': [],
            ':zero': 0,
            ':emptyVersions': [],
            ':defaultVisibility': migratedRecord.visibility || 'private',
            ':defaultAccess': migratedRecord.accessLevel || 50,
            ':defaultModeration': 'approved',
            ':defaultSystemGenerated': false,
          }
        })
      );
      
      console.log('Successfully updated schema version for media record', { memorialId, uuid });
    } catch (error) {
      console.error('Failed to update schema version:', error, { memorialId, uuid });
      // Don't throw - this is a background operation
    }
  }

  async getMediaByUuid(
    memorialId: string,
    uuid: string
  ): Promise<MediaRecord | null> {
    // Since uuid === mediaId in our schema, we can query directly
    return this.getMedia(memorialId, uuid);
  }

  async deleteMedia(memorialId: string, uuid: string): Promise<void> {
    await this.client.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
      })
    );
  }

  async updateMediaStatus(
    memorialId: string,
    uuid: string,
    status: MediaRecord['status']
  ): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
        UpdateExpression:
          'SET #status = :status, updatedAt = :updatedAt, #version = #version + :incr',
        ExpressionAttributeNames: {
          '#status': 'status',
          '#version': 'version',
        },
        ExpressionAttributeValues: {
          ':status': status,
          ':updatedAt': new Date().toISOString(),
          ':incr': 1,
        },
      })
    );
  }

  async markMediaAsDeleted(memorialId: string, uuid: string): Promise<void> {
    const deletedAt = new Date().toISOString();

    try {
      const updateCommand = new UpdateCommand({
        TableName: this.tableName,
        Key: { memorialId, mediaId: uuid },
        UpdateExpression:
          'SET deletedAt = :deletedAt, #status = :status, updatedAt = :updatedAt, #version = #version + :incr',
        ExpressionAttributeNames: {
          '#status': 'status',
          '#version': 'version',
        },
        ExpressionAttributeValues: {
          ':deletedAt': deletedAt,
          ':status': 'deleted',
          ':updatedAt': deletedAt,
          ':incr': 1,
        },
        ReturnValues: 'ALL_NEW',
      });

      await this.client.send(updateCommand);
    } catch (error) {
      console.error('Error marking media as deleted:', error);
      throw error;
    }
  }

  async getMediaByUploader(uploadedByUserId: string) {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'UploaderIndex',
        KeyConditionExpression: 'uploadedByUserId = :uploadedByUserId',
        ExpressionAttributeValues: {
          ':uploadedByUserId': uploadedByUserId,
        },
      })
    );

    return response.Items as MediaRecord[];
  }

  async getMediaWithSocialCounts(
    params: GetMediaWithSocialParams
  ): Promise<GetMediaWithSocialResult> {
    const {
      memorialId,
      mediaIds,
      userId,
      includeRecentComments = false,
      includeRecentLikes = false,
      recentCommentsLimit = 3,
      recentLikesLimit = 5,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      limit,
      lastEvaluatedKey,
    } = params;

    try {
      // First, get the basic media records
      let mediaRecords: MediaRecord[];
      let finalLastEvaluatedKey: Record<string, unknown> | undefined;

      if (mediaIds && mediaIds.length > 0) {
        // Get specific media items
        const promises = mediaIds.map((mediaId) =>
          this.getMedia(memorialId, mediaId)
        );
        const results = await Promise.all(promises);
        mediaRecords = results.filter(
          (record) => record !== null
        ) as MediaRecord[];
      } else {
        // Get all media for memorial with pagination
        const mediaResult = await this.getMediaByMemorial(
          memorialId,
          limit,
          lastEvaluatedKey ? JSON.parse(lastEvaluatedKey) : undefined
        );
        mediaRecords = mediaResult.items;
        finalLastEvaluatedKey = mediaResult.lastKey;
      }

      if (mediaRecords.length === 0) {
        return {
          media: [],
          lastEvaluatedKey: finalLastEvaluatedKey ? JSON.stringify(finalLastEvaluatedKey) : undefined,
          totalCount: 0,
        };
      }

      // Prepare parallel queries for social data
      const socialDataPromises = mediaRecords.map(
        async (media): Promise<MediaRecordWithSocial> => {
          const socialPromises: Promise<unknown>[] = [
            // Get likes count
            this.likesClient.getLikesCount({
              memorialId: media.memorialId,
              mediaId: media.uuid,
            }),
            // Get comments count
            this.commentsClient.getCommentsCount(media.memorialId, media.uuid),
            // Check if user has liked (if userId provided)
            userId
              ? this.likesClient.hasUserLiked({
                  memorialId: media.memorialId,
                  mediaId: media.uuid,
                  userId,
                })
              : Promise.resolve(false),
          ];

          // Add optional recent data queries
          if (includeRecentComments) {
            socialPromises.push(
              this.commentsClient
                .getCommentsByMedia({
                  memorialId: media.memorialId,
                  mediaId: media.uuid,
                  limit: recentCommentsLimit,
                  sortOrder: 'desc',
                })
                .then((result) => result.comments)
            );
          }

          if (includeRecentLikes) {
            socialPromises.push(
              this.likesClient
                .getLikesByMedia({
                  memorialId: media.memorialId,
                  mediaId: media.uuid,
                  limit: recentLikesLimit,
                })
                .then((result) => result.likes)
            );
          }

          const results = await Promise.all(socialPromises);

          const [likesCount, commentsCount, userHasLiked] = results as [
            number,
            number,
            boolean
          ];
          const recentComments = includeRecentComments
            ? (results[3] as unknown[])
            : undefined;
          const recentLikes = includeRecentLikes
            ? (results[includeRecentComments ? 4 : 3] as unknown[])
            : undefined;

          // Calculate last social activity timestamp
          let lastSocialActivityAt: string | undefined;
          const timestamps: string[] = [];

          if (recentComments && (recentComments as CommentRecord[]).length > 0) {
            timestamps.push((recentComments as CommentRecord[])[0].createdAt);
          }
          if (recentLikes && (recentLikes as LikeRecord[]).length > 0) {
            timestamps.push((recentLikes as LikeRecord[])[0].createdAt);
          }

          if (timestamps.length > 0) {
            timestamps.sort(
              (a, b) => new Date(b).getTime() - new Date(a).getTime()
            );
            lastSocialActivityAt = timestamps[0];
          }

          // Calculate simple engagement score (can be enhanced later)
          const socialEngagementScore = likesCount * 1 + commentsCount * 3; // Comments weighted more than likes

          return {
            ...media,
            likesCount,
            commentsCount,
            userHasLiked,
            ...(recentComments && { recentComments: recentComments as CommentRecord[] }),
            ...(recentLikes && { recentLikes: recentLikes as LikeRecord[] }),
            ...(lastSocialActivityAt && { lastSocialActivityAt }),
            socialEngagementScore,
          };
        }
      );

      // Execute all social data queries in parallel
      const mediaWithSocial = await Promise.all(socialDataPromises);

      // Apply sorting if requested
      if (
        sortBy === 'lastActivity' &&
        mediaWithSocial.some((m) => m.lastSocialActivityAt)
      ) {
        mediaWithSocial.sort((a, b) => {
          const timeA = a.lastSocialActivityAt
            ? new Date(a.lastSocialActivityAt).getTime()
            : 0;
          const timeB = b.lastSocialActivityAt
            ? new Date(b.lastSocialActivityAt).getTime()
            : 0;
          return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
        });
      } else if (sortBy === 'engagement') {
        mediaWithSocial.sort((a, b) => {
          const scoreA = a.socialEngagementScore || 0;
          const scoreB = b.socialEngagementScore || 0;
          return sortOrder === 'desc' ? scoreB - scoreA : scoreA - scoreB;
        });
      }

      // Calculate social summary
      const socialSummary = {
        totalLikes: mediaWithSocial.reduce((sum, m) => sum + m.likesCount, 0),
        totalComments: mediaWithSocial.reduce(
          (sum, m) => sum + m.commentsCount,
          0
        ),
        mostEngagedMedia: mediaWithSocial.reduce((prev, current) =>
          (current.socialEngagementScore || 0) >
          (prev.socialEngagementScore || 0)
            ? current
            : prev
        ).uuid,
        recentActivity:
          mediaWithSocial
            .filter((m) => m.lastSocialActivityAt)
            .sort(
              (a, b) =>
                new Date(b.lastSocialActivityAt!).getTime() -
                new Date(a.lastSocialActivityAt!).getTime()
            )[0]?.lastSocialActivityAt || '',
      };

      return {
        media: mediaWithSocial,
        lastEvaluatedKey: finalLastEvaluatedKey ? JSON.stringify(finalLastEvaluatedKey) : undefined,
        totalCount: mediaWithSocial.length,
        socialSummary,
      };
    } catch (error) {
      console.error('DynamoDB Error getting media with social counts:', error);
      throw error;
    }
  }

  /**
   * Update media record with the provided data
   * Supports partial updates and maintains audit trail with edit history
   */
  async updateMedia(
    memorialId: string,
    uuid: string,
    updateData: MediaUpdateInput,
    updatedBy: string,
    userAgent?: string,
    ipAddress?: string
  ): Promise<MediaRecord> {
    try {
      // First get the current record to maintain edit history
      const currentRecord = await this.getMedia(memorialId, uuid);
      if (!currentRecord) {
        throw new Error('Media record not found');
      }

      // Build edit history entries for changed fields
      const editHistoryEntries: EditHistoryEntry[] = [];
      const now = new Date().toISOString();

      // Track changes for edit history
      Object.entries(updateData).forEach(([field, newValue]) => {
        if (newValue !== undefined) {
          const oldValue = (currentRecord as unknown as Record<string, unknown>)[field];
          if (oldValue !== newValue) {
            editHistoryEntries.push({
              editedAt: now,
              editedBy: updatedBy,
              field,
              oldValue: oldValue?.toString(),
              newValue: newValue?.toString(),
              userAgent,
              ipAddress,
            });
          }
        }
      });

      // Build dynamic update expression
      const updateExpressions: string[] = [];
      const expressionAttributeNames: Record<string, string> = {};
      const expressionAttributeValues: Record<string, unknown> = {};

      // Update provided fields
      if (updateData.caption !== undefined) {
        updateExpressions.push('#caption = :caption');
        expressionAttributeNames['#caption'] = 'caption';
        expressionAttributeValues[':caption'] = updateData.caption;
      }

      if (updateData.textContent !== undefined) {
        updateExpressions.push('#textContent = :textContent');
        expressionAttributeNames['#textContent'] = 'textContent';
        expressionAttributeValues[':textContent'] = updateData.textContent;
      }

      if (updateData.contributorFirstName !== undefined) {
        updateExpressions.push('#contributorFirstName = :contributorFirstName');
        expressionAttributeNames['#contributorFirstName'] = 'contributorFirstName';
        expressionAttributeValues[':contributorFirstName'] = updateData.contributorFirstName;
      }

      if (updateData.contributorLastName !== undefined) {
        updateExpressions.push('#contributorLastName = :contributorLastName');
        expressionAttributeNames['#contributorLastName'] = 'contributorLastName';
        expressionAttributeValues[':contributorLastName'] = updateData.contributorLastName;
      }

      if (updateData.contributorRelationship !== undefined) {
        updateExpressions.push('#contributorRelationship = :contributorRelationship');
        expressionAttributeNames['#contributorRelationship'] = 'contributorRelationship';
        expressionAttributeValues[':contributorRelationship'] = updateData.contributorRelationship;
      }

      if (updateData.contributorEmail !== undefined) {
        updateExpressions.push('#contributorEmail = :contributorEmail');
        expressionAttributeNames['#contributorEmail'] = 'contributorEmail';
        expressionAttributeValues[':contributorEmail'] = updateData.contributorEmail;
      }

      if (updateData.contributorPhone !== undefined) {
        updateExpressions.push('#contributorPhone = :contributorPhone');
        expressionAttributeNames['#contributorPhone'] = 'contributorPhone';
        expressionAttributeValues[':contributorPhone'] = updateData.contributorPhone;
      }

      // Add audit fields
      updateExpressions.push('#updatedAt = :updatedAt');
      updateExpressions.push('#version = #version + :incr');
      updateExpressions.push('#lastEditedAt = :lastEditedAt');
      updateExpressions.push('#lastEditedBy = :lastEditedBy');

      // Update edit history and count
      if (editHistoryEntries.length > 0) {
        updateExpressions.push('#editHistory = list_append(if_not_exists(#editHistory, :emptyList), :newEntries)');
        updateExpressions.push('#editCount = if_not_exists(#editCount, :zero) + :editIncr');
        updateExpressions.push('#firstEditedAt = if_not_exists(#firstEditedAt, :firstEditTime)');
        
        expressionAttributeNames['#editHistory'] = 'editHistory';
        expressionAttributeNames['#editCount'] = 'editCount';
        expressionAttributeNames['#firstEditedAt'] = 'firstEditedAt';
        expressionAttributeValues[':emptyList'] = [];
        expressionAttributeValues[':newEntries'] = editHistoryEntries;
        expressionAttributeValues[':zero'] = 0;
        expressionAttributeValues[':editIncr'] = editHistoryEntries.length;
        expressionAttributeValues[':firstEditTime'] = now;
      }

      expressionAttributeNames['#updatedAt'] = 'updatedAt';
      expressionAttributeNames['#version'] = 'version';
      expressionAttributeNames['#lastEditedAt'] = 'lastEditedAt';
      expressionAttributeNames['#lastEditedBy'] = 'lastEditedBy';

      expressionAttributeValues[':updatedAt'] = now;
      expressionAttributeValues[':incr'] = 1;
      expressionAttributeValues[':lastEditedAt'] = now;
      expressionAttributeValues[':lastEditedBy'] = updatedBy;

      // Execute the update
      const result = await this.client.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { memorialId, mediaId: uuid },
          UpdateExpression: `SET ${updateExpressions.join(', ')}`,
          ExpressionAttributeNames: expressionAttributeNames,
          ExpressionAttributeValues: expressionAttributeValues,
          ReturnValues: 'ALL_NEW',
          // Ensure the record exists and hasn't been deleted
          ConditionExpression: 'attribute_exists(memorialId) AND attribute_not_exists(deletedAt)',
        })
      );

      const updatedRecord = result.Attributes as MediaRecord;
      
      // Log the update for audit purposes
      console.log('Media record updated successfully', {
        memorialId,
        uuid,
        updatedBy,
        fieldsChanged: editHistoryEntries.map(e => e.field),
        editCount: updatedRecord.editCount,
      });

      return updatedRecord;
    } catch (error) {
      console.error('Error updating media record:', error);
      
      // Handle conditional check failures
      if (error instanceof Error && error.name === 'ConditionalCheckFailedException') {
        throw new Error('Media record not found or has been deleted');
      }
      
      throw error;
    }
  }

  /**
   * Update media processing status with optional metadata
   * This is a specialized update method for media processing
   */
  async updateMediaProcessingStatus(
    memorialId: string,
    uuid: string,
    status: MediaRecord['processingStatus'],
    metadata?: {
      width?: number;
      height?: number;
      duration?: number;
      thumbnailKey?: string;
      processedKey?: string;
    }
  ): Promise<void> {
    // Use the existing updateProcessingStatus method
    await this.updateProcessingStatus(memorialId, uuid, status, metadata);
  }

  /**
   * Get text content from DynamoDB for text-type media
   * This is the primary method for reading text content in the new architecture
   */
  async getTextContentFromDB(
    memorialId: string,
    uuid: string
  ): Promise<{
    textContent: string | null;
    lastEditedAt?: string;
    lastEditedBy?: string;
    wordCount: number;
    characterCount: number;
    editCount?: number;
  }> {
    try {
      const mediaRecord = await this.getMedia(memorialId, uuid);
      
      if (!mediaRecord) {
        return {
          textContent: null,
          wordCount: 0,
          characterCount: 0,
        };
      }

      // Validate this is a text media type
      if (mediaRecord.mediaType !== 'text') {
        throw new Error('Media record is not of type text');
      }

      const textContent = mediaRecord.textContent || null;
      const wordCount = textContent ? textContent.split(/\s+/).filter(word => word.length > 0).length : 0;
      const characterCount = textContent ? textContent.length : 0;

      return {
        textContent,
        lastEditedAt: mediaRecord.lastEditedAt,
        lastEditedBy: mediaRecord.lastEditedBy,
        wordCount,
        characterCount,
        editCount: mediaRecord.editCount,
      };
    } catch (error) {
      console.error('Error getting text content from DynamoDB:', error);
      throw error;
    }
  }

  /**
   * Update text content in DynamoDB with validation
   * This replaces the S3-based text storage approach
   */
  async updateTextContent(
    memorialId: string,
    uuid: string,
    newContent: string,
    updatedBy: string,
  ): Promise<MediaRecord> {
    try {
      // Validate content length (50K character limit)
      if (newContent.length > 50000) {
        throw new Error('Text content must be 50,000 characters or less');
      }

      // Use the existing updateMedia method with textContent
      const updateData: MediaUpdateInput = {
        textContent: newContent,
      };

      const updatedRecord = await this.updateMedia(
        memorialId,
        uuid,
        updateData,
        updatedBy
      );

      console.log('Text content updated successfully', {
        memorialId,
        uuid,
        updatedBy,
        characterCount: newContent.length,
        wordCount: newContent.split(/\s+/).filter(word => word.length > 0).length,
        editCount: updatedRecord.editCount,
      });

      return updatedRecord;
    } catch (error) {
      console.error('Error updating text content:', error);
      throw error;
    }
  }

  /**
   * Create a text memory record with content stored directly in DynamoDB
   * This method stores text content in the textContent field instead of S3
   */
  async createTextMemory(data: {
    memorialId: string;
    userId: string;
    textContent: string;
    caption?: string;
    contributorFirstName?: string;
    contributorLastName?: string;
    contributorRelationship?: string;
  }): Promise<MediaRecord> {
    console.log('createTextMemory called with data:', {
      memorialId: data.memorialId,
      userId: data.userId,
      textContentLength: data.textContent?.length || 0,
      textContentPreview: data.textContent?.substring(0, 100) + '...',
      caption: data.caption,
      contributorFirstName: data.contributorFirstName,
      contributorLastName: data.contributorLastName,
      contributorRelationship: data.contributorRelationship,
      tableName: this.tableName,
    });

    // Validate content length
    if (data.textContent.length > 50000) {
      throw new Error('Text content must be 50,000 characters or less');
    }

    const uuid = crypto.randomUUID();
    const now = new Date().toISOString();

    // For text memories, we don't need S3 storage
    const record: MediaRecord = {
      memorialId: data.memorialId,
      mediaId: uuid,
      uuid,
      status: 'public',
      s3Key: '', // Empty for text memories stored in DynamoDB
      contentType: 'text/plain',
      mediaType: 'text',
      fileSize: data.textContent.length, // Character count as file size
      originalFileName: 'text-memory.txt',
      processingStatus: 'completed', // Text doesn't need processing
      uploadedByUserId: data.userId,
      textContent: data.textContent, // Store content directly in DynamoDB
      createdAt: now,
      updatedAt: now,
      version: 1,
      schemaVersion: CURRENT_MEDIA_SCHEMA_VERSION,
      editHistory: [],
      editCount: 0,
      contentVersions: [],
      visibility: 'private',
      accessLevel: 50,
      moderationStatus: 'approved',
      viewCount: 0,
      downloadCount: 0,
      isSystemGenerated: false,
      ...(data.caption && { caption: data.caption }),
      ...(data.contributorFirstName && {
        contributorFirstName: data.contributorFirstName,
      }),
      ...(data.contributorLastName && {
        contributorLastName: data.contributorLastName,
      }),
      ...(data.contributorRelationship && {
        contributorRelationship: data.contributorRelationship,
      }),
    };

    console.log('About to save record to DynamoDB:', {
      uuid,
      memorialId: record.memorialId,
      mediaType: record.mediaType,
      textContentLength: record.textContent?.length || 0,
      textContentExists: !!record.textContent,
      textContentType: typeof record.textContent,
      tableName: this.tableName,
      recordKeys: Object.keys(record),
    });

    try {
      const putCommand = new PutCommand({
        TableName: this.tableName,
        Item: record,
      });

      console.log('PutCommand created, about to send to DynamoDB:', {
        tableName: this.tableName,
        itemKeys: Object.keys(record),
        textContentInItem: 'textContent' in record,
        textContentValue: record.textContent ? `${record.textContent.substring(0, 50)}...` : 'null/undefined',
      });

      const result = await this.client.send(putCommand);

      console.log('DynamoDB PutCommand successful:', {
        result,
        uuid,
        memorialId: data.memorialId,
        tableName: this.tableName,
      });

      // Verify the record was actually saved by reading it back
      const verifyCommand = new GetCommand({
        TableName: this.tableName,
        Key: { memorialId: data.memorialId, mediaId: uuid },
      });

      const verifyResult = await this.client.send(verifyCommand);
      console.log('Verification read from DynamoDB:', {
        found: !!verifyResult.Item,
        hasTextContent: !!(verifyResult.Item?.textContent),
        textContentLength: verifyResult.Item?.textContent?.length || 0,
        textContentPreview: verifyResult.Item?.textContent ? 
          verifyResult.Item.textContent.substring(0, 100) + '...' : 
          'null/undefined',
        allFields: Object.keys(verifyResult.Item || {}),
      });

      console.log('Text memory created successfully', {
        memorialId: data.memorialId,
        uuid,
        userId: data.userId,
        characterCount: data.textContent.length,
        wordCount: data.textContent.split(/\s+/).filter(word => word.length > 0).length,
        savedTextContentLength: verifyResult.Item?.textContent?.length || 0,
      });

      return record;
    } catch (error) {
      console.error('DynamoDB Error creating text memory:', error);
      console.error('Error details:', {
        errorName: error instanceof Error ? error.name : 'Unknown',
        errorMessage: error instanceof Error ? error.message : String(error),
        errorCode: (error as { code?: string })?.code || 'Unknown',
        tableName: this.tableName,
        recordData: {
          memorialId: data.memorialId,
          uuid,
          textContentLength: data.textContent?.length,
        },
      });
      throw error;
    }
  }
}
