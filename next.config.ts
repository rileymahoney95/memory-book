import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    domains: [
      '<S3_BUCKET_NAME>.s3.us-east-1.amazonaws.com',
    ],
  },
};

export default nextConfig;
