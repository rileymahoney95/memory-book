'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Upload, Camera, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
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

  // Cleanup blob URLs on unmount or when existingPhotoUrl changes
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Update preview when existingPhotoUrl changes
  useEffect(() => {
    setPreviewUrl(existingPhotoUrl || null);
  }, [existingPhotoUrl]);

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    // Prevent form submission
    event.preventDefault();
    event.stopPropagation();

    const file = event.target.files?.[0];
    if (!file) return;

    // Debug file type
    console.log('File details:', {
      name: file.name,
      type: file.type,
      size: file.size,
      allowedTypes: ALLOWED_MIME_TYPES.image,
    });

    // Validate file type
    if (!ALLOWED_MIME_TYPES.image.includes(file.type)) {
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

    // Clear any existing preview URL to avoid conflicts
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    // Show preview of new file
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    setIsUploading(true);
    setProgress(0);
    onUploadStart?.();

    try {
      // Sanitize filename to ensure it passes validation
      const sanitizeFilename = (filename: string): string => {
        // Remove any characters that don't match the validation regex
        const baseName = filename.replace(/[^a-zA-Z0-9 _.-]/g, '');
        // Ensure it doesn't start with a dot
        const cleaned = baseName.startsWith('.') ? baseName.substring(1) : baseName;
        // Ensure it's not empty
        return cleaned || `photo_${Date.now()}.jpg`;
      };

      const sanitizedFilename = sanitizeFilename(file.name);
      
      // Prepare upload data with sanitized filename
      const uploadData = {
        memorialId,
        filename: sanitizedFilename,
        contentType: file.type,
        isMainPhoto,
        ...(coverIndex !== undefined && { coverIndex }),
      };
      
      console.log('Uploading photo with data:', {
        originalFileName: file.name,
        sanitizedFileName: sanitizedFilename,
        fileSize: file.size,
        contentType: file.type,
        memorialId,
        isMainPhoto,
        coverIndex,
      });

      // Get presigned URL for upload
      const presignedResponse = await fetch('/api/memorial/photo-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(uploadData),
      });

      if (!presignedResponse.ok) {
        const errorData = await presignedResponse.json().catch(() => ({}));
        console.error('Upload URL generation failed:', {
          status: presignedResponse.status,
          statusText: presignedResponse.statusText,
          errorData,
        });
        throw new Error(
          errorData.message || errorData.error || 'Failed to get upload URL'
        );
      }

      const { url, fields, key } = await presignedResponse.json();

      // Create form data for S3 upload
      const formData = new FormData();

      // Add all the fields from the presigned URL first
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
          console.error('Status:', xhr.status);
          console.error('Response headers:', xhr.getAllResponseHeaders());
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

  const handleRemovePhoto = () => {
    // Clean up blob URL if it exists
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const photoType = isMainPhoto
    ? 'Main Photo'
    : `Cover Photo ${coverIndex + 1}`;

  return (
    <div className='space-y-4'>
      {/* Preview Area */}
      <div
        className={cn(
          'relative rounded-lg overflow-hidden border-2 border-dashed transition-colors',
          'w-full h-48',
          previewUrl
            ? 'border-amber-200 bg-amber-50'
            : 'border-gray-300 bg-gray-50 hover:border-amber-300 hover:bg-amber-50'
        )}
      >
        {previewUrl ? (
          <div className='relative w-full h-full group'>
            <Image
              src={previewUrl}
              alt={photoType}
              fill
              className='object-cover'
            />
            {/* Change button overlay */}
            <div className='absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center'>
              <Button
                type='button'
                size='sm'
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                disabled={isUploading}
                className='bg-amber-500 hover:bg-amber-600'
              >
                <Upload className='h-4 w-4 mr-1' />
                Change
              </Button>
            </div>
          </div>
        ) : (
          <div
            className='flex flex-col items-center justify-center h-full cursor-pointer'
            onClick={() => fileInputRef.current?.click()}
          >
            <div className='flex flex-col items-center space-y-2 text-center p-4'>
              <div className='flex h-10 w-10 items-center justify-center rounded-full bg-amber-100'>
                <Camera className='h-5 w-5 text-amber-600' />
              </div>
              <div className='space-y-1'>
                <p className='text-sm font-medium text-gray-700'>
                  {isMainPhoto
                    ? 'Add main photo'
                    : `Add cover photo ${coverIndex + 1}`}
                </p>
                <p className='text-xs text-gray-500'>
                  Click to upload or drag and drop
                </p>
                <p className='text-xs text-gray-400'>
                  PNG, JPG, GIF up to {FILE_SIZE_LIMITS.image / (1024 * 1024)}MB
                </p>
              </div>
            </div>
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

      <div className='space-y-2'>
        <Button
          type='button'
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
          disabled={isUploading}
          className={cn(
            'w-full',
            previewUrl
              ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
              : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
          )}
          size='sm'
        >
          <Upload className='h-4 w-4 mr-2' />
          {isUploading
            ? 'Uploading...'
            : previewUrl
            ? 'Change Photo'
            : `Upload ${photoType}`}
        </Button>

        {isUploading && (
          <div className='space-y-2'>
            <Progress value={progress} className='w-full h-2' />
            <p className='text-xs text-center text-muted-foreground'>
              Uploading... {progress}%
            </p>
          </div>
        )}
      </div>

      {/* Helper text for main photo */}
      {isMainPhoto && !previewUrl && (
        <p className='text-xs text-muted-foreground text-center'>
          This photo will be displayed prominently on the memorial page
        </p>
      )}
    </div>
  );
}
