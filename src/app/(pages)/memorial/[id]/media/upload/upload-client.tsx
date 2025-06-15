'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import MediaUpload from '@/components/media-upload/media-upload';
import { MediaType } from '@/lib/s3/types';
import { useAuthRedirect } from '@/lib/auth-utils-client';

interface UploadPageClientProps {
  memorialId: string;
}

export default function UploadPageClient({
  memorialId,
}: UploadPageClientProps) {
  const { data: session, status: sessionStatus } = useSession();
  const { redirectToLogin } = useAuthRedirect();
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  useEffect(() => {
    if (sessionStatus === 'loading') return; // Still loading

    if (!session) {
      redirectToLogin(); // Will redirect to login with current URL as callback
      return;
    }
  }, [session, sessionStatus, redirectToLogin]);

  const handleUploadComplete = (metadata: {
    key: string;
    mediaType: MediaType;
    contentType: string;
  }) => {
    setUploadStatus({
      type: 'success',
      message: 'Upload complete! Processing media...',
    });
  };

  const handleError = (error: string) => {
    setUploadStatus({
      type: 'error',
      message: error,
    });
  };

  if (sessionStatus === 'loading') {
    return (
      <div className='max-w-4xl mx-auto p-6'>
        <div className='text-center'>
          <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto'></div>
          <p className='mt-2 text-gray-600'>Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className='max-w-4xl mx-auto p-6'>
        <div className='text-center'>
          <p className='text-gray-600'>Redirecting to login...</p>
        </div>
      </div>
    );
  }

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

      {uploadStatus.type && (
        <div
          className={`p-4 rounded-lg ${
            uploadStatus.type === 'success'
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {uploadStatus.message}
        </div>
      )}
    </div>
  );
}
