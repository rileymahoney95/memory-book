'use client';

import { useState, useRef, forwardRef, useImperativeHandle } from 'react';
import { useSession } from 'next-auth/react';
import {
  MediaType,
  ALLOWED_MIME_TYPES,
  FILE_SIZE_LIMITS,
} from '@/lib/s3/types';

interface MediaUploadProps {
  memorialId: string;
  onUploadComplete?: (metadata: {
    key: string;
    mediaType: MediaType;
    contentType: string;
  }) => void;
  onError?: (error: string) => void;
  onUploadStart?: () => void;
}

export interface MediaUploadRef {
  triggerUpload: () => void;
  isUploading: boolean;
}

const MediaUpload = forwardRef<MediaUploadRef, MediaUploadProps>(
  ({ memorialId, onUploadComplete, onError, onUploadStart }, ref) => {
    const { data: session, status: sessionStatus } = useSession();
    const [isUploading, setIsUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Expose methods to parent component
    useImperativeHandle(ref, () => ({
      triggerUpload: () => fileInputRef.current?.click(),
      isUploading,
    }));

    // Don't render if session is loading or user is not authenticated
    if (sessionStatus === 'loading') {
      return (
        <div className='px-4 py-2 bg-gray-300 text-gray-600 rounded-lg'>
          Loading...
        </div>
      );
    }

    if (!session?.user?.id) {
      return (
        <div className='px-4 py-2 bg-red-100 text-red-600 rounded-lg'>
          Please sign in to upload media
        </div>
      );
    }

    const getMediaType = (file: File): MediaType | null => {
      for (const [type, mimeTypes] of Object.entries(ALLOWED_MIME_TYPES)) {
        if (mimeTypes.includes(file.type)) {
          return type as MediaType;
        }
      }
      return null;
    };

    const handleFileSelect = async (
      event: React.ChangeEvent<HTMLInputElement>
    ) => {
      const file = event.target.files?.[0];
      if (!file) return;

      // Call onUploadStart to clear any existing status messages
      onUploadStart?.();

      const mediaType = getMediaType(file);
      if (!mediaType) {
        onError?.('Unsupported file type');
        return;
      }

      if (file.size > FILE_SIZE_LIMITS[mediaType]) {
        onError?.(
          `File too large. Maximum size is ${
            FILE_SIZE_LIMITS[mediaType] / (1024 * 1024)
          }MB`
        );
        return;
      }

      setIsUploading(true);
      setProgress(0);

      try {
        const timestamp = Date.now();
        // Get presigned URL
        const response = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memorialId,
            userId: session.user.id,
            filename: file.name,
            contentType: file.type,
            mediaType,
            fileSize: file.size,
            timestamp,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to get upload URL');
        }

        const { url, fields, key } = await response.json();

        // Create form data for S3 upload
        const formData = new FormData();
        Object.entries(fields).forEach(([fieldName, value]) => {
          formData.append(fieldName, value as string);
        });
        formData.append('file', file);

        // Upload to S3 with progress tracking
        const xhr = new XMLHttpRequest();
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            setProgress(Math.round((event.loaded / event.total) * 100));
          }
        });

        xhr.addEventListener('load', async () => {
          if (xhr.status === 200 || xhr.status === 201 || xhr.status === 204) {
            try {
              // Create metadata record in DynamoDB
              const metadataResponse = await fetch('/api/media/metadata', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  memorialId,
                  key,
                  mediaType,
                  contentType: file.type,
                  fileSize: file.size,
                }),
              });

              if (!metadataResponse.ok) {
                throw new Error('Failed to create metadata record');
              }

              await metadataResponse.json();
              onUploadComplete?.({ key, mediaType, contentType: file.type });
            } catch (error) {
              console.error('Metadata creation error:', error);
              throw new Error(
                'Upload succeeded but failed to create metadata record'
              );
            }
          } else {
            console.error('Upload failed with status:', xhr.status);
            console.error('Response:', xhr.responseText);
            throw new Error(`Upload failed with status ${xhr.status}`);
          }
          setIsUploading(false);
          setProgress(0);
        });

        xhr.addEventListener('error', (e) => {
          console.error('Upload error:', e);
          throw new Error('Upload failed: Network error');
        });

        xhr.open('POST', url);
        xhr.send(formData);
      } catch (error) {
        setIsUploading(false);
        setProgress(0);
        onError?.(error instanceof Error ? error.message : 'Upload failed');
      }
    };

    return (
      <div className='relative'>
        <input
          ref={fileInputRef}
          type='file'
          onChange={handleFileSelect}
          disabled={isUploading}
          className='hidden'
          accept={Object.values(ALLOWED_MIME_TYPES).flat().join(',')}
        />
        {isUploading && (
          <div className='mt-2'>
            <div className='h-2 bg-gray-200 rounded'>
              <div
                className='h-full bg-blue-500 rounded transition-all duration-300'
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className='text-sm text-gray-600 mt-1'>{progress}%</p>
          </div>
        )}
      </div>
    );
  }
);

export default MediaUpload;
