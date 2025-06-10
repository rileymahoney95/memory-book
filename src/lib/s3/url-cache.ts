/*
 * TODO: PRODUCTION MIGRATION TO CLOUDFRONT
 * =====================================
 *
 * This caching system is a temporary solution to handle credential rotation issues
 * and improve performance. For production, we should migrate to CloudFront + S3:
 *
 * BENEFITS OF CLOUDFRONT MIGRATION:
 * - 🌍 Global CDN with edge locations worldwide (faster load times)
 * - 💰 Lower costs (no presigned URL API calls, cheaper bandwidth)
 * - ⚡ Better performance (cached at edge, no server round trips)
 * - 🔒 Better security (OAC - Origin Access Control)
 * - 📈 Better scalability (handles traffic spikes automatically)
 * - 🛠️ Easier maintenance (no cache invalidation logic needed)
 *
 * MIGRATION STEPS:
 * 1. Create CloudFront distribution with S3 as origin
 * 2. Configure Origin Access Control (OAC) to replace OAI
 * 3. Update S3 bucket policy to only allow CloudFront access
 * 4. Add custom domain and SSL certificate
 * 5. Configure cache behaviors:
 *    - Images: Cache for 1 year (memorials don't change often)
 *    - Videos: Cache for 6 months
 *    - Private content: Use signed CloudFront URLs for access control
 * 6. Update code to use CloudFront URLs instead of presigned S3 URLs:
 *
 *    Before: https://bucket.s3.region.amazonaws.com/key?X-Amz-Signature=...
 *    After:  https://your-domain.cloudfront.net/key
 *
 * 7. Environment variables to add:
 *    - CLOUDFRONT_DOMAIN=your-domain.cloudfront.net
 *    - CLOUDFRONT_PRIVATE_KEY_ID (for signed URLs if needed)
 *    - CLOUDFRONT_PRIVATE_KEY (for signed URLs if needed)
 *
 * IMPLEMENTATION EXAMPLE:
 * ```typescript
 * // In S3MediaStorage class
 * getPublicUrl(key: string): string {
 *   if (process.env.CLOUDFRONT_DOMAIN) {
 *     return `https://${process.env.CLOUDFRONT_DOMAIN}/${key}`;
 *   }
 *   return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
 * }
 *
 * // For private content (if needed)
 * getSignedCloudFrontUrl(key: string, expiresIn: number): string {
 *   // Use AWS CloudFront SDK to create signed URLs
 * }
 * ```
 *
 * ESTIMATED MIGRATION TIME: 2-3 days
 * ESTIMATED COST SAVINGS: 60-80% on bandwidth + API call costs
 * ESTIMATED PERFORMANCE IMPROVEMENT: 40-70% faster load times globally
 */

interface CachedUrl {
  url: string;
  expires: number;
  generatedAt: number;
}

class UrlCache {
  private cache = new Map<string, CachedUrl>();
  private readonly CACHE_DURATION = 5400000; // 1.5 hours in milliseconds
  private readonly SAFETY_BUFFER = 300000; // 5 minutes in milliseconds

  /**
   * Get a cached presigned URL or generate a new one if expired/missing
   *
   * @param key S3 object key
   * @param generator Function to generate new presigned URL
   * @returns Promise<string> Valid presigned URL
   */
  async getOrGenerate(
    key: string,
    generator: () => Promise<string>
  ): Promise<string> {
    const cached = this.cache.get(key);
    const now = Date.now();

    // Check if we have a valid cached URL (with safety buffer)
    if (cached && now < cached.expires - this.SAFETY_BUFFER) {
      console.log(
        `Cache HIT for key: ${key} (expires in ${Math.round(
          (cached.expires - now) / 60000
        )} minutes)`
      );
      return cached.url;
    }

    // Generate new URL
    console.log(`Cache MISS for key: ${key} - generating new presigned URL`);
    const url = await generator();

    // Cache the new URL
    this.cache.set(key, {
      url,
      expires: now + this.CACHE_DURATION,
      generatedAt: now,
    });

    // Clean up expired entries to prevent memory leaks
    this.cleanup();

    return url;
  }

  /**
   * Invalidate cache for a specific key
   * Useful when you know an object has been updated/deleted
   */
  invalidate(key: string): void {
    this.cache.delete(key);
    console.log(`Cache invalidated for key: ${key}`);
  }

  /**
   * Clear all cached URLs
   * Useful for credential rotation scenarios
   */
  clearAll(): void {
    const count = this.cache.size;
    this.cache.clear();
    console.log(`Cache cleared: ${count} entries removed`);
  }

  /**
   * Get cache statistics for monitoring
   */
  getStats(): {
    size: number;
    entries: Array<{ key: string; expiresIn: number }>;
  } {
    const now = Date.now();
    const entries = Array.from(this.cache.entries()).map(([key, cached]) => ({
      key,
      expiresIn: Math.max(0, Math.round((cached.expires - now) / 1000)),
    }));

    return {
      size: this.cache.size,
      entries,
    };
  }

  /**
   * Remove expired entries from cache
   * Called automatically but can be called manually for cleanup
   */
  private cleanup(): void {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [key, cached] of this.cache.entries()) {
      if (now >= cached.expires) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      console.log(`Cache cleanup: ${cleanedCount} expired entries removed`);
    }
  }
}

// Singleton instance
// TODO: In production, replace with Redis for multi-instance deployments
// Redis implementation would look like:
// ```typescript
// import Redis from 'ioredis';
// const redis = new Redis(process.env.REDIS_URL);
//
// async getOrGenerate(key: string, generator: () => Promise<string>): Promise<string> {
//   const cached = await redis.get(`presigned:${key}`);
//   if (cached) {
//     const { url, expires } = JSON.parse(cached);
//     if (Date.now() < expires - SAFETY_BUFFER) {
//       return url;
//     }
//   }
//
//   const url = await generator();
//   await redis.setex(`presigned:${key}`, 5400, JSON.stringify({
//     url,
//     expires: Date.now() + CACHE_DURATION
//   }));
//   return url;
// }
// ```
export const urlCache = new UrlCache();

// Export for testing and manual cache management
export { UrlCache };
