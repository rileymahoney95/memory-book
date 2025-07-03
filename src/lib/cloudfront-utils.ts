/**
 * CloudFront URL utilities
 * Shared functions for generating CloudFront URLs across client and server components
 */

/**
 * Get CloudFront URL for client components
 * Uses NEXT_PUBLIC_ environment variable accessible in browser, with server fallback
 */
export const getCloudFrontUrl = (s3Key: string): string => {
  let cloudFrontDomain: string | undefined;

  // Check if we're in the browser environment
  if (typeof window !== 'undefined') {
    cloudFrontDomain = process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN;
  } else {
    // Fallback to server-side environment variable during SSR/hydration
    cloudFrontDomain =
      process.env.CLOUDFRONT_DOMAIN ||
      process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN;
  }

  if (cloudFrontDomain) {
    return `https://${cloudFrontDomain}/${s3Key}`;
  }

  // Fallback to API route
  return `/api/media/${s3Key}`;
};

/**
 * Get CloudFront URL for server components
 * Uses server-side environment variable
 */
export const getServerCloudFrontUrl = (s3Key: string): string => {
  const cloudFrontDomain = process.env.CLOUDFRONT_DOMAIN;

  if (cloudFrontDomain) {
    return `https://${cloudFrontDomain}/${s3Key}`;
  }

  // Fallback to API route
  return `/api/media/${s3Key}`;
};

/**
 * Get CloudFront URL with cache busting
 */
export const getCloudFrontUrlWithCacheBust = (
  s3Key: string,
  version?: string
): string => {
  const baseUrl = getCloudFrontUrl(s3Key);
  const cacheBuster = version || Date.now().toString();

  // If it's already a CloudFront URL, add cache buster
  if (baseUrl.includes('cloudfront.net')) {
    return `${baseUrl}?v=${cacheBuster}`;
  }

  // If it's an API route, add cache buster
  return `${baseUrl}?v=${cacheBuster}`;
};
