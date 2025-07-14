import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '<S3_BUCKET_NAME>.s3.us-east-1.amazonaws.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '<CLOUDFRONT_DOMAIN>',
        port: '',
        pathname: '/**',
      },
    ],
  },
  serverExternalPackages: [
    '@aws-sdk/client-dynamodb',
    '@aws-sdk/lib-dynamodb',
    '@aws-sdk/client-s3',
    '@aws-sdk/s3-presigned-post',
    '@aws-sdk/s3-request-presigner',
    // Pino packages to resolve transport bundling issues
    'pino',
    'pino-pretty',
    'thread-stream',
    'pino-worker',
    'pino-file',
  ],
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Externalize AWS SDK modules for server-side rendering
      config.externals = [
        ...config.externals,
        '@aws-sdk/client-dynamodb',
        '@aws-sdk/lib-dynamodb',
        '@aws-sdk/client-s3',
        '@aws-sdk/s3-presigned-post',
        '@aws-sdk/s3-request-presigner',
        // Pino packages to resolve transport bundling issues
        'pino',
        'pino-pretty',
        'thread-stream',
        'pino-worker',
        'pino-file',
      ];
    }
    return config;
  },
};

export default nextConfig;
