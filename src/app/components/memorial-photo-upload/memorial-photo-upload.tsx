'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import { ALLOWED_MIME_TYPES, FILE_SIZE_LIMITS } from '@/lib/s3/types';

interface MemorialPhotoUploadProps {
  memorialId: string;
  isMainPhoto?: boolean;
  coverIndex?: number;
  onUploadComplete?: (photoUrl: string) => void;
  onError?: (error: string) => void;
  onUploadStart?: () => void;
  existingPhotoUrl?: string;
}

export default function MemorialPhotoUpload({
  memorialId,
  isMainPhoto = true,
  coverIndex = 0,
  onUploadComplete,
  onError,
  onUploadStart,
  existingPhotoUrl,
}: MemorialPhotoUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    existingPhotoUrl || null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    // Prevent any chance of form submission
    event.preventDefault();
    event.stopPropagation();

    const file = event.target.files?.[0];
    if (!file) return;

    // Get the exact content type from the file
    const contentType = file.type;
    console.log('contentType', contentType);

    // Validate file type
    if (!ALLOWED_MIME_TYPES.image.includes(contentType)) {
      onError?.('Only image files are allowed (JPEG, PNG, GIF)');
      return;
    }

    // Validate file size
    if (file.size > FILE_SIZE_LIMITS.image) {
      onError?.(
        `File too large. Maximum size is ${
          FILE_SIZE_LIMITS.image / (1024 * 1024)
        }MB`
      );
      return;
    }

    // Show preview
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    setIsUploading(true);
    setProgress(0);
    onUploadStart?.();

    try {
      // Get presigned URL for upload
      const presignedResponse = await fetch('/api/memorial/photo-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memorialId,
          filename: file.name,
          contentType: contentType, // Ensure we're passing the exact content type
          isMainPhoto,
          coverIndex,
        }),
      });

      if (!presignedResponse.ok) {
        throw new Error('Failed to get upload URL');
      }

      const { url, fields, key } = await presignedResponse.json();

      // Create form data for S3 upload
      const formData = new FormData();

      // Important: Set Content-Type field first
      formData.append('Content-Type', contentType);

      // Then add all the other fields from the presigned URL
      Object.entries(fields).forEach(([fieldName, value]) => {
        formData.append(fieldName, value as string);
      });

      // IMPORTANT: Append the file at the end of the form data
      formData.append('file', file);

      // Upload directly to S3
      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          setProgress(Math.round((event.loaded / event.total) * 100));
        }
      });

      xhr.open('POST', url);

      // Don't set Content-Type header manually - let the browser set it with the boundary
      // This is critical for multipart form uploads

      xhr.onload = async () => {
        if (xhr.status === 204 || xhr.status === 200) {
          // Update the memorial with the photo information
          const updateResponse = await fetch(
            `/api/memorial/${memorialId}/update-photo`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                photoKey: key,
                isMainPhoto,
                coverIndex,
              }),
            }
          );

          if (updateResponse.ok) {
            const { photoUrl } = await updateResponse.json();
            onUploadComplete?.(photoUrl);
          } else {
            throw new Error('Failed to update memorial with photo');
          }
        } else {
          console.error('Upload failed:', xhr.responseText);
          throw new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`);
        }
        setIsUploading(false);
      };

      xhr.onerror = () => {
        console.error('XHR error');
        onError?.('Upload failed. Please try again.');
        setIsUploading(false);
      };

      xhr.send(formData);
    } catch (error) {
      console.error('Upload error:', error);
      onError?.(error instanceof Error ? error.message : 'Upload failed');
      setIsUploading(false);
    }
  };

  const photoType = isMainPhoto
    ? 'Main Photo'
    : `Cover Photo ${coverIndex + 1}`;

  return (
    <div className='relative'>
      {/* Preview Area */}
      <div
        className={`mb-4 ${
          isMainPhoto ? 'w-40 h-40' : 'w-full h-32'
        } rounded-lg overflow-hidden relative bg-gray-100 border border-gray-300`}
      >
        {previewUrl ? (
          <Image
            src={previewUrl}
            alt={photoType}
            fill
            className='object-cover'
          />
        ) : (
          <div className='flex items-center justify-center h-full'>
            <span className='text-gray-400 text-sm text-center px-4'>
              {isMainPhoto
                ? 'Add a main photo of your loved one'
                : `Add cover photo ${coverIndex + 1}`}
            </span>
          </div>
        )}
      </div>

      {/* Upload Controls */}
      <input
        ref={fileInputRef}
        type='file'
        onChange={handleFileSelect}
        disabled={isUploading}
        className='hidden'
        accept={ALLOWED_MIME_TYPES.image.join(',')}
      />

      <button
        type='button'
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          fileInputRef.current?.click();
        }}
        disabled={isUploading}
        className='px-4 py-2 text-sm bg-blue-500 text-white rounded-lg disabled:opacity-50 hover:bg-blue-600 transition-colors'
      >
        {isUploading
          ? 'Uploading...'
          : previewUrl
          ? 'Change Photo'
          : `Upload ${photoType}`}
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
