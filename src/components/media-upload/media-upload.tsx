'use client';

import { useState, useRef } from 'react';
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
}

export default function MediaUpload({
  memorialId,
  onUploadComplete,
  onError,
}: MediaUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        className='px-4 py-2 bg-blue-500 text-white rounded-lg disabled:opacity-50'
      >
        {isUploading ? 'Uploading...' : 'Share a Memory'}
      </button>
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
