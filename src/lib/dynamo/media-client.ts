import {
  QueryCommand,
  GetCommand,
  DeleteCommand,
  PutCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { BaseDynamoClient } from './dynamo-client';
import { MediaRecord } from './types/media.record';
import {
  MediaRecordWithSocial,
  GetMediaWithSocialParams,
  GetMediaWithSocialResult,
} from './types/media-with-social';
import { DynamoCommentsClient } from './comments-client';
import { DynamoLikesClient } from './likes-client';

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
    lastEvaluatedKey?: any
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
    const expressionValues: Record<string, any> = {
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

    return (response.Item as MediaRecord) || null;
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
      let finalLastEvaluatedKey: any;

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
          lastEvaluatedKey
        );
        mediaRecords = mediaResult.items;
        finalLastEvaluatedKey = mediaResult.lastKey;
      }

      if (mediaRecords.length === 0) {
        return {
          media: [],
          lastEvaluatedKey: finalLastEvaluatedKey,
          totalCount: 0,
        };
      }

      // Prepare parallel queries for social data
      const socialDataPromises = mediaRecords.map(
        async (media): Promise<MediaRecordWithSocial> => {
          const socialPromises: Promise<any>[] = [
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
            ? (results[3] as any[])
            : undefined;
          const recentLikes = includeRecentLikes
            ? (results[includeRecentComments ? 4 : 3] as any[])
            : undefined;

          // Calculate last social activity timestamp
          let lastSocialActivityAt: string | undefined;
          const timestamps: string[] = [];

          if (recentComments && recentComments.length > 0) {
            timestamps.push(recentComments[0].createdAt);
          }
          if (recentLikes && recentLikes.length > 0) {
            timestamps.push(recentLikes[0].createdAt);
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
            ...(recentComments && { recentComments }),
            ...(recentLikes && { recentLikes }),
            ...(lastSocialActivityAt && { lastSocialActivityAt }),
            socialEngagementScore,
          };
        }
      );

      // Execute all social data queries in parallel
      let mediaWithSocial = await Promise.all(socialDataPromises);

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
        lastEvaluatedKey: finalLastEvaluatedKey,
        totalCount: mediaWithSocial.length,
        socialSummary,
      };
    } catch (error) {
      console.error('DynamoDB Error getting media with social counts:', error);
      throw error;
    }
  }
}
