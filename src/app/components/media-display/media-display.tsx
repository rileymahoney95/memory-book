'use client';

import Image from 'next/image';
import { MediaMetadataRecord } from '@/lib/dynamo/types/media-metadata.record';

interface MediaDisplayProps {
  metadata: MediaMetadataRecord;
  priority?: boolean;
  className?: string;
}

export default function MediaDisplay({
  metadata,
  priority = false,
  className = '',
}: MediaDisplayProps) {
  const imageUrl = `/api/media/${
    metadata.processingStatus === 'completed'
      ? metadata.processedKey
      : metadata.s3Key
  }`;
  const thumbnailUrl = metadata.thumbnailKey
    ? `/api/media/${metadata.thumbnailKey}`
    : undefined;

  // Custom loader to handle our API route
  const imageLoader = ({ src, width }: { src: string; width: number }) => {
    return `${src}?w=${width}`;
  };

  if (metadata.mediaType === 'image') {
    return (
      <div className={`relative ${className}`}>
        <Image
          loader={imageLoader}
          unoptimized // Disable Next.js image optimization since we're using S3
          src={imageUrl}
          alt={metadata.originalFilename}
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
            unoptimized // Disable Next.js image optimization
            src={thumbnailUrl}
            alt={metadata.originalFilename}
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
