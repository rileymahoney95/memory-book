'use client';

import { useState } from 'react';
import MediaUpload from '@/app/components/media-upload/media-upload';
import { MediaType } from '@/lib/s3/types';

interface UploadPageClientProps {
  memorialId: string;
}

export default function UploadPageClient({ memorialId }: UploadPageClientProps) {
  const [status, setStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const handleUploadComplete = (metadata: {
    key: string;
    mediaType: MediaType;
    contentType: string;
  }) => {
    setStatus({
      type: 'success',
      message: 'Upload complete! Processing media...',
    });
  };

  const handleError = (error: string) => {
    setStatus({
      type: 'error',
      message: error,
    });
  };

  return (
    <div className='max-w-4xl mx-auto p-6'>
      <h1 className='text-2xl font-bold mb-6'>Share a Memory</h1>

      <div className='mb-8'>
        <MediaUpload
          memorialId={memorialId}
          onUploadComplete={handleUploadComplete}
          onError={handleError}
        />
      </div>

      {status.type && (
        <div
          className={`p-4 rounded-lg ${
            status.type === 'success'
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {status.message}
        </div>
      )}
    </div>
  );
} 