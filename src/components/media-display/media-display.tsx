'use client';

import Image from 'next/image';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { getCloudFrontUrl } from '@/lib/cloudfront-utils';

interface MediaDisplayProps {
  metadata: MediaRecord;
  priority?: boolean;
  className?: string;
}

// Using imported CloudFront utility

export default function MediaDisplay({
  metadata,
  priority = false,
  className = '',
}: MediaDisplayProps) {
  // Use CloudFront URLs instead of API routes
  const imageUrl = getCloudFrontUrl(
    metadata.processingStatus === 'completed' && metadata.processedKey
      ? metadata.processedKey
      : metadata.s3Key
  );
  
  const thumbnailUrl = metadata.thumbnailKey
    ? getCloudFrontUrl(metadata.thumbnailKey)
    : undefined;

  // Remove custom loader since CloudFront handles optimization
  const imageLoader = ({ src }: { src: string }) => {
    return src; // CloudFront handles caching and optimization
  };

  if (metadata.mediaType === 'image') {
    return (
      <div className={`relative ${className}`}>
        <Image
          loader={imageLoader}
          unoptimized={false} // Enable optimization with CloudFront
          src={imageUrl}
          alt={metadata.originalFileName}
          fill
          className='object-cover rounded-lg'
          priority={priority}
          sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
        />
        {metadata.processingStatus === 'processing' && (
          <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-lg'>
            <p className='text-white'>Processing...</p>
          </div>
        )}
      </div>
    );
  }

  if (metadata.mediaType === 'video') {
    return (
      <div className={`relative ${className}`}>
        {thumbnailUrl ? (
          <Image
            loader={imageLoader}
            unoptimized={false}
            src={thumbnailUrl}
            alt={metadata.originalFileName}
            fill
            className='object-cover rounded-lg'
            priority={priority}
            sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
          />
        ) : (
          <div className='absolute inset-0 bg-gray-200 rounded-lg' />
        )}
        <div className='absolute inset-0 flex items-center justify-center'>
          <div className='w-12 h-12 bg-black bg-opacity-50 rounded-full flex items-center justify-center'>
            <svg
              className='w-6 h-6 text-white'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z'
              />
            </svg>
          </div>
        </div>
        {metadata.processingStatus === 'processing' && (
          <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-lg'>
            <p className='text-white'>Processing...</p>
          </div>
        )}
      </div>
    );
  }

  return null;
}
