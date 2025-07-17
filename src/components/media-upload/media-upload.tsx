'use client';

import { useState, useRef, forwardRef, useImperativeHandle, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import {
  MediaType,
  ALLOWED_MIME_TYPES,
  FILE_SIZE_LIMITS,
} from '@/lib/s3/types';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Upload, Video } from 'lucide-react';
import { 
  generateVideoThumbnailWithFallback,
  VideoThumbnailResult,
  isVideoThumbnailSupported
} from '@/lib/utils/video-thumbnail';
import { 
  generateThumbnailSafely,
  ThumbnailGenerationResult,
  VideoThumbnailErrorHandler
} from '@/lib/utils/video-thumbnail-error-handler';
import Image from 'next/image';

interface MediaUploadProps {
  memorialId: string;
  onUploadComplete?: (metadata: {
    key: string;
    uuid: string;
    mediaType: MediaType;
    contentType: string;
    clientThumbnail?: VideoThumbnailResult;
  }) => void;
  onError?: (error: string) => void;
  onUploadStart?: () => void;
  onFileSelect?: (file: File, thumbnail?: VideoThumbnailResult) => void;
  showContributorFields?: boolean;
  showCaptionField?: boolean;
}

export interface MediaUploadRef {
  triggerUpload: () => void;
  isUploading: boolean;
}

const MediaUpload = forwardRef<MediaUploadRef, MediaUploadProps>(
  (
    {
      memorialId,
      onUploadComplete,
      onError,
      onUploadStart,
      onFileSelect,
      showContributorFields = false,
      showCaptionField = false,
    },
    ref
  ) => {
    const { data: session, status: sessionStatus } = useSession();
    const [isUploading, setIsUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [contributorFirstName, setContributorFirstName] = useState('');
    const [contributorLastName, setContributorLastName] = useState('');
    const [caption, setCaption] = useState('');
    const [clientThumbnail, setClientThumbnail] = useState<VideoThumbnailResult | null>(null);
    const [isGeneratingThumbnail, setIsGeneratingThumbnail] = useState(false);
    const [thumbnailError, setThumbnailError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isVideoThumbnailSupportedState] = useState(isVideoThumbnailSupported());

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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (!((session as any)?.user as { id?: string })?.id) {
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

    const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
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

      setSelectedFile(file);
      setClientThumbnail(null);
      setThumbnailError(null);
      
      // Call onFileSelect callback
      onFileSelect?.(file);

      // Generate client-side thumbnail for video files
      if (mediaType === 'video' && isVideoThumbnailSupportedState) {
        setIsGeneratingThumbnail(true);
        console.log('Generating client-side thumbnail for video:', file.name);
        
        try {
          const result = await generateThumbnailSafely(file, {
            seekTime: 1,
            maxWidth: 640,
            quality: 0.8,
            timeout: 10000
          });
          
          if (result.success && result.thumbnail) {
            setClientThumbnail(result.thumbnail);
            console.log('Client thumbnail generated successfully:', {
              dimensions: result.thumbnail.thumbnailDimensions,
              duration: result.thumbnail.duration,
              fallbackUsed: result.fallbackUsed,
              retryCount: result.retryCount
            });
            
            // Update the parent with the thumbnail
            onFileSelect?.(file, result.thumbnail);
            
            // Show info if fallback was used
            if (result.fallbackUsed) {
              console.info('Thumbnail generated using fallback method');
            }
          } else {
            const errorReport = VideoThumbnailErrorHandler.getErrorReport(file);
            console.warn('Client thumbnail generation failed:', {
              error: result.error,
              errorReport
            });
            
            // Set user-friendly error message
            if (result.error?.includes('not fully supported')) {
              setThumbnailError('Server will generate thumbnail');
            } else if (result.error?.includes('not supported')) {
              setThumbnailError('Server will generate thumbnail');
            } else if (result.error?.includes('too large')) {
              setThumbnailError('Video file too large');
            } else {
              setThumbnailError('Server will generate thumbnail');
            }
          }
        } catch (error) {
          console.error('Unexpected error during thumbnail generation:', error);
          setThumbnailError('Unexpected error occurred');
        } finally {
          setIsGeneratingThumbnail(false);
        }
      }

      // If no additional fields are required, upload immediately
      if (!showContributorFields && !showCaptionField) {
        handleUpload(file);
      }
    };

    const handleTextUpload = async (file: File) => {
      setIsUploading(true);
      setProgress(0);
      onUploadStart?.();

      try {
        // Read the text content from the file
        const textContent = await file.text();

        console.log('MediaUpload: Uploading text file via DynamoDB-primary API', {
          filename: file.name,
          contentLength: textContent.length,
          memorialId,
        });

        // Use the new DynamoDB-primary text upload API
        const response = await fetch('/api/media/text-upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memorialId,
            textContent: textContent.trim(),
            caption: caption.trim() || undefined,
            contributorFirstName: contributorFirstName.trim() || undefined,
            contributorLastName: contributorLastName.trim() || undefined,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || `Failed to upload text file: ${response.status}`);
        }

        const result = await response.json();
        
        if (!result.success) {
          throw new Error(result.message || 'Failed to upload text file');
        }

        console.log('MediaUpload: Text file uploaded successfully via DynamoDB', {
          uuid: result.data?.uuid,
          textContentLength: result.data?.textContent?.length || 0,
        });

        setProgress(100);

        // Call the completion callback
        if (onUploadComplete) {
          onUploadComplete({
            key: result.data.uuid, // Use UUID as key for consistency
            uuid: result.data.uuid,
            mediaType: 'text',
            contentType: 'text/plain',
          });
        }

        // Reset form
        setSelectedFile(null);
        setContributorFirstName('');
        setContributorLastName('');
        setCaption('');
        setClientThumbnail(null);
        setThumbnailError(null);
        
      } catch (error) {
        console.error('MediaUpload: Text upload error:', error);
        onError?.(error instanceof Error ? error.message : 'Failed to upload text file');
      } finally {
        setIsUploading(false);
        setProgress(0);
      }
    };

    const handleUpload = async (file?: File) => {
      const fileToUpload = file || selectedFile;
      if (!fileToUpload) return;

      const mediaType = getMediaType(fileToUpload);
      if (!mediaType) {
        onError?.('Unsupported file type');
        return;
      }

      // For text files, use DynamoDB-primary approach instead of S3
      if (mediaType === 'text') {
        await handleTextUpload(fileToUpload);
        return;
      }

      // Call onUploadStart to clear any existing status messages
      onUploadStart?.();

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
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            userId: ((session as any)?.user as { id?: string })?.id,
            filename: fileToUpload.name,
            contentType: fileToUpload.type,
            mediaType,
            fileSize: fileToUpload.size,
            timestamp,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to get upload URL');
        }

        const { url, fields, key, uuid } = await response.json();

        // Create form data for S3 upload
        const formData = new FormData();
        Object.entries(fields).forEach(([fieldName, value]) => {
          formData.append(fieldName, value as string);
        });
        formData.append('file', fileToUpload);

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
                  contentType: fileToUpload.type,
                  fileSize: fileToUpload.size,
                  caption: showCaptionField ? caption : undefined,
                  contributorFirstName: showContributorFields
                    ? contributorFirstName
                    : undefined,
                  contributorLastName: showContributorFields
                    ? contributorLastName
                    : undefined,
                }),
              });

              if (!metadataResponse.ok) {
                throw new Error('Failed to create metadata record');
              }

              await metadataResponse.json();
              onUploadComplete?.({
                key,
                uuid,
                mediaType,
                contentType: fileToUpload.type,
                clientThumbnail: clientThumbnail || undefined,
              });

              // Reset form after successful upload
              setSelectedFile(null);
              setCaption('');
              setContributorFirstName('');
              setContributorLastName('');
              setClientThumbnail(null);
              setThumbnailError(null);
              if (fileInputRef.current) {
                fileInputRef.current.value = '';
              }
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
      <div className='space-y-4'>
        <input
          ref={fileInputRef}
          type='file'
          onChange={handleFileSelect}
          disabled={isUploading}
          className='hidden'
          accept={Object.values(ALLOWED_MIME_TYPES).flat().join(',')}
        />

        {!selectedFile ? (
          <Button
            type='button'
            variant='outline'
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className='w-full h-24 border-2 border-dashed border-gray-300 hover:border-gray-400'
          >
            <div className='text-center'>
              <Upload className='h-6 w-6 mx-auto mb-2 text-gray-500' />
              <p className='text-sm text-gray-600'>Click to select file</p>
            </div>
          </Button>
        ) : (
          <div className='space-y-4'>
            <div className='p-3 bg-gray-50 rounded-lg'>
              <div className='flex items-start gap-3'>
                {/* Video thumbnail preview */}
                {getMediaType(selectedFile) === 'video' && (
                  <div className='flex-shrink-0 w-24 h-16 bg-gray-200 rounded-lg overflow-hidden'>
                    {isGeneratingThumbnail ? (
                      <div className='w-full h-full flex items-center justify-center bg-gray-300'>
                        <div className='animate-spin rounded-full h-6 w-6 border-2 border-blue-500 border-t-transparent'></div>
                      </div>
                    ) : clientThumbnail ? (
                      <Image
                        src={clientThumbnail.dataUrl}
                        alt='Video preview'
                        width={clientThumbnail.thumbnailDimensions.width}
                        height={clientThumbnail.thumbnailDimensions.height}
                        className='w-full h-full object-cover'
                      />
                    ) : thumbnailError ? (
                      <div className='w-full h-full flex items-center justify-center bg-gray-300 text-gray-500'>
                        <Video className='h-4 w-4' />
                      </div>
                    ) : (
                      <div className='w-full h-full flex items-center justify-center bg-gray-300 text-gray-500'>
                        <Video className='h-4 w-4' />
                      </div>
                    )}
                  </div>
                )}
                
                <div className='flex-1'>
                  <p className='text-sm font-medium text-gray-700'>
                    Selected: {selectedFile.name}
                  </p>
                  <p className='text-xs text-gray-500'>
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  {clientThumbnail && (
                    <p className='text-xs text-gray-500 mt-1'>
                      Duration: {Math.floor(clientThumbnail.duration / 60)}:{(Math.floor(clientThumbnail.duration) % 60).toString().padStart(2, '0')}
                    </p>
                  )}
                  {isGeneratingThumbnail && (
                    <p className='text-xs text-blue-600 mt-1'>Generating preview...</p>
                  )}
                  {thumbnailError && (
                    <div className='mt-1'>
                      <p className='text-xs text-blue-600'>{thumbnailError}</p>
                      {(thumbnailError.includes('Server will generate') || thumbnailError.includes('not supported')) && (
                        <p className='text-xs text-gray-500 mt-1'>Upload will proceed normally</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {showContributorFields && (
              <div className='space-y-3'>
                <Label className='text-sm font-medium text-gray-700'>
                  Who is sharing this memory? (Optional)
                </Label>
                <div className='grid grid-cols-2 gap-3'>
                  <div>
                    <Label
                      htmlFor='contributorFirstName'
                      className='text-xs text-gray-600'
                    >
                      First Name
                    </Label>
                    <Input
                      id='contributorFirstName'
                      placeholder='First name'
                      value={contributorFirstName}
                      onChange={(e) => setContributorFirstName(e.target.value)}
                      className='mt-1'
                    />
                  </div>
                  <div>
                    <Label
                      htmlFor='contributorLastName'
                      className='text-xs text-gray-600'
                    >
                      Last Name
                    </Label>
                    <Input
                      id='contributorLastName'
                      placeholder='Last name'
                      value={contributorLastName}
                      onChange={(e) => setContributorLastName(e.target.value)}
                      className='mt-1'
                    />
                  </div>
                </div>
              </div>
            )}

            {showCaptionField && (
              <div className='space-y-2'>
                <Label
                  htmlFor='caption'
                  className='text-sm font-medium text-gray-700'
                >
                  Caption (Optional)
                </Label>
                <Textarea
                  id='caption'
                  placeholder='Add a caption to describe this memory...'
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className='resize-none'
                  rows={3}
                />
              </div>
            )}

            <div className='flex gap-3'>
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  setSelectedFile(null);
                  setCaption('');
                  setContributorFirstName('');
                  setContributorLastName('');
                  setClientThumbnail(null);
                  setThumbnailError(null);
                  if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                  }
                }}
                disabled={isUploading}
                className='flex-1'
              >
                Cancel
              </Button>
              <Button
                type='button'
                onClick={() => handleUpload()}
                disabled={isUploading}
                className='flex-1'
              >
                {isUploading ? 'Uploading...' : 'Upload'}
              </Button>
            </div>
          </div>
        )}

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

MediaUpload.displayName = 'MediaUpload';

export default MediaUpload;
