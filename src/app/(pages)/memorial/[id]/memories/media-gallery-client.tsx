'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { createPortal } from 'react-dom';
import { getCloudFrontUrl } from '@/lib/cloudfront-utils';
import { VideoThumbnailResult } from '@/lib/utils/video-thumbnail';
import Image from 'next/image';

// Extended MediaRecord with client thumbnail support
interface MediaRecordWithClientThumbnail extends MediaRecord {
  clientThumbnail?: {
    dataUrl: string;
    originalDimensions: {
      width: number;
      height: number;
    };
    thumbnailDimensions: {
      width: number;
      height: number;
    };
    duration: number;
  };
}

interface MediaGalleryClientProps {
  initialItems: MediaRecord[];
  memorialId: string;
  hasMore: boolean;
  initialLastKey?: Record<string, unknown>;
  onNewUpload?: (metadata: { key: string; uuid: string; mediaType: string; contentType: string; clientThumbnail?: VideoThumbnailResult }) => void;
}

export default function MediaGalleryClient({
  initialItems,
  memorialId,
  hasMore: initialHasMore,
  initialLastKey,
  onNewUpload,
}: MediaGalleryClientProps) {
  const [items, setItems] = useState<MediaRecordWithClientThumbnail[]>(initialItems);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaRecordWithClientThumbnail | null>(null);
  const [lastKey, setLastKey] = useState<Record<string, unknown> | undefined>(initialLastKey);
  const observer = useRef<IntersectionObserver | null>(null);
  const lastItemRef = useRef<HTMLDivElement | null>(null);
  const [clientThumbnails, setClientThumbnails] = useState<Map<string, VideoThumbnailResult>>(new Map());

  // Modal management
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleMediaClick = (media: MediaRecordWithClientThumbnail) => {
    setSelectedMedia(media);
    setIsModalOpen(true);
    // Prevent scrolling when modal is open
    document.body.style.overflow = 'hidden';
  };

  const closeModal = () => {
    setIsModalOpen(false);
    // Re-enable scrolling
    document.body.style.overflow = 'auto';
  };

  const navigateMedia = useCallback((direction: 'prev' | 'next') => {
    if (!selectedMedia) return;

    const currentIndex = items.findIndex(
      (item) => item.uuid === selectedMedia.uuid
    );
    if (currentIndex === -1) return;

    let newIndex;
    if (direction === 'next') {
      newIndex = (currentIndex + 1) % items.length;
    } else {
      newIndex = (currentIndex - 1 + items.length) % items.length;
    }

    setSelectedMedia(items[newIndex]);
  }, [selectedMedia, items]);

  // Function to add client thumbnail for a media item
  const addClientThumbnail = useCallback((mediaId: string, thumbnail: VideoThumbnailResult) => {
    setClientThumbnails(prev => new Map(prev).set(mediaId, thumbnail));
  }, []);

  // Function to handle new upload with client thumbnail
  const handleNewUpload = useCallback((metadata: { key: string; uuid: string; mediaType: string; contentType: string; clientThumbnail?: VideoThumbnailResult }) => {
    console.log('MediaGalleryClient: Handling new upload with metadata:', metadata);
    
    if (metadata.clientThumbnail) {
      console.log('MediaGalleryClient: Adding client thumbnail for:', metadata.uuid);
      addClientThumbnail(metadata.uuid, metadata.clientThumbnail);
    }
    
    // Create a new media record for immediate display
    const newMediaRecord: MediaRecordWithClientThumbnail = {
      uuid: metadata.uuid,
      memorialId: memorialId,
      mediaId: metadata.uuid, // Same as uuid for DynamoDB
      s3Key: metadata.key,
      mediaType: metadata.mediaType as 'image' | 'video' | 'audio' | 'text',
      contentType: metadata.contentType,
      fileSize: 0, // Will be updated when metadata is created
      originalFileName: metadata.key, // Use key as filename for now
      uploadedByUserId: '', // Will be set properly in the backend
      status: 'public' as 'public' | 'private' | 'deleted',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1,
      processingStatus: metadata.mediaType === 'video' ? 'processing' : 'completed',
      clientThumbnail: metadata.clientThumbnail
    };
    
    // Add the new item to the beginning of the list for immediate display
    setItems(prevItems => [newMediaRecord, ...prevItems]);
    
    // Call the parent callback if provided
    if (onNewUpload) {
      onNewUpload(metadata);
    }
  }, [addClientThumbnail, memorialId, onNewUpload]);

  // Effect to handle server thumbnail updates with error handling
  useEffect(() => {
    // Check for items that now have server thumbnails but used to have client thumbnails
    items.forEach(item => {
      if (item.mediaType === 'video' && item.thumbnailKey && clientThumbnails.has(item.uuid)) {
        // Server thumbnail is now available, we can keep both for fallback
        console.log(`Server thumbnail ready for ${item.uuid}, keeping client thumbnail as fallback`);
        // Don't remove client thumbnail - it serves as a fallback
      }
      
      // Handle failed processing status
      if (item.mediaType === 'video' && item.processingStatus === 'failed' && clientThumbnails.has(item.uuid)) {
        console.warn(`Server thumbnail generation failed for ${item.uuid}, keeping client thumbnail`);
        // Keep the client thumbnail since server processing failed
      }
    });
  }, [items, clientThumbnails]);

  // Expose upload handler to parent component
  useEffect(() => {
    if (onNewUpload) {
      // The parent component should call handleNewUpload when uploads complete
      console.log('MediaGalleryClient: Upload handler ready for parent component');
    }
  }, [onNewUpload, handleNewUpload]);

  // Fetch more items
  const fetchMoreItems = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      // Build URL with proper lastKey handling
      let url = `/api/media/list/${memorialId}`;
      if (lastKey !== undefined && lastKey !== null) {
        url += `?lastKey=${encodeURIComponent(JSON.stringify(lastKey))}`;
      }

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch more items');

      const data = await response.json();

      // Deduplicate items to prevent duplicate keys
      const existingUuids = new Set(items.map((item) => item.uuid));
      const newItems = data.items.filter(
        (item: MediaRecord) => !existingUuids.has(item.uuid)
      );

      setItems((prevItems) => [...prevItems, ...newItems]);
      setLastKey(data.lastKey);
      setHasMore(!!data.lastKey);
    } catch (error) {
      console.error('Error fetching more items:', error);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, memorialId, lastKey, items]);

  // Setup intersection observer for infinite scrolling
  useEffect(() => {
    if (loading) return;

    if (observer.current) observer.current.disconnect();

    observer.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore) {
        fetchMoreItems();
      }
    });

    if (lastItemRef.current) {
      observer.current.observe(lastItemRef.current);
    }

    return () => {
      if (observer.current) {
        observer.current.disconnect();
      }
    };
  }, [loading, hasMore, fetchMoreItems]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isModalOpen) return;

      if (e.key === 'Escape') {
        closeModal();
      } else if (e.key === 'ArrowRight') {
        navigateMedia('next');
      } else if (e.key === 'ArrowLeft') {
        navigateMedia('prev');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen, navigateMedia]);

  // Using imported CloudFront utility

  // Helper function to get the appropriate media source
  const getMediaSource = (media: MediaRecord, useProcessed = true) => {
    if (
      media.mediaType === 'image' ||
      (useProcessed && media.processingStatus === 'completed')
    ) {
      return getCloudFrontUrl(
        useProcessed && media.processingStatus === 'completed' && media.processedKey
          ? media.processedKey
          : media.s3Key
      );
    }
    return getCloudFrontUrl(media.s3Key);
  };

  // Helper function to get thumbnail for a media item
  const getThumbnailSource = (media: MediaRecordWithClientThumbnail) => {
    if (media.mediaType === 'image') {
      return getMediaSource(media);
    }

    // For videos, prioritize server thumbnail over client thumbnail
    if (media.mediaType === 'video') {
      // First check for server-generated thumbnail (higher quality)
      if (media.thumbnailKey) {
        console.log(`Using server thumbnail for ${media.uuid}`);
        return getCloudFrontUrl(media.thumbnailKey);
      }

      // Then check if there's a client thumbnail for this media
      const clientThumbnail = clientThumbnails.get(media.uuid) || media.clientThumbnail;
      if (clientThumbnail) {
        console.log(`Using client thumbnail for ${media.uuid}`);
        return clientThumbnail.dataUrl;
      }
      
      // Show processing state for videos without thumbnails
      if (media.processingStatus === 'processing') {
        console.log(`Video ${media.uuid} is still processing, using placeholder`);
      }
    }

    // Fallback to an inline SVG video placeholder
    return getVideoPlaceholderDataUrl();
  };

  // Inline SVG placeholder for broken images
  const getPlaceholderDataUrl = () => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="150" viewBox="0 0 200 150">
        <rect width="200" height="150" fill="#f3f4f6"/>
        <g fill="#9ca3af">
          <rect x="20" y="20" width="160" height="110" rx="8" fill="none" stroke="#9ca3af" stroke-width="2"/>
          <circle cx="50" cy="50" r="8"/>
          <path d="M30 100 L60 70 L90 100 L120 60 L170 110 L170 120 L30 120 Z"/>
        </g>
        <text x="100" y="140" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#6b7280">
          Image not found
        </text>
      </svg>
    `;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  };

  // Inline SVG placeholder for video thumbnails
  const getVideoPlaceholderDataUrl = () => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="150" viewBox="0 0 200 150">
        <rect width="200" height="150" fill="#1f2937"/>
        <g fill="#9ca3af">
          <circle cx="100" cy="75" r="25" fill="#374151"/>
          <path d="M90 65 L110 75 L90 85 Z" fill="#9ca3af"/>
        </g>
      </svg>
    `;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  };

  return (
    <>
      <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'>
        {items.map((item, index) => {
          // Determine if this is the last item
          const isLastItem = index === items.length - 1;

          return (
            <div
              key={item.uuid}
              ref={isLastItem ? lastItemRef : null}
              className='aspect-video relative rounded-lg overflow-hidden cursor-pointer transform transition-transform hover:scale-[1.02] shadow-sm hover:shadow-md border border-gray-200'
              onClick={() => handleMediaClick(item)}
            >
              <div className='w-full h-full bg-gray-100'>
                <Image
                  src={getThumbnailSource(item)}
                  alt={item.caption || item.originalFileName || 'Media'}
                  fill
                  className='object-cover'
                  onError={(e) => {
                    // Enhanced error handling for thumbnail loading with proper cascade
                    const img = e.target as HTMLImageElement;
                    const currentSrc = img.src;
                    
                    console.log(`Thumbnail failed to load for ${item.uuid}, current src:`, currentSrc);
                    
                    // If this was a server thumbnail that failed, try client thumbnail
                    if ((currentSrc.includes('cloudfront') || currentSrc.includes('s3')) && 
                        !currentSrc.startsWith('data:')) {
                      const clientThumbnail = clientThumbnails.get(item.uuid) || item.clientThumbnail;
                      if (clientThumbnail) {
                        console.log(`Server thumbnail failed for ${item.uuid}, falling back to client thumbnail`);
                        img.src = clientThumbnail.dataUrl;
                        return;
                      }
                    }
                    
                    // If client thumbnail failed or no client thumbnail available, use placeholder
                    console.log(`Using placeholder for ${item.uuid}`);
                    img.src = item.mediaType === 'video' ? getVideoPlaceholderDataUrl() : getPlaceholderDataUrl();
                    img.onerror = null; // Prevent infinite loop
                  }}
                />

                {/* Show video icon for videos */}
                {item.mediaType === 'video' && (
                  <div className='absolute inset-0 flex items-center justify-center'>
                    <div className='bg-black bg-opacity-30 rounded-full p-3'>
                      <svg
                        xmlns='http://www.w3.org/2000/svg'
                        className='h-8 w-8 text-white'
                        fill='none'
                        viewBox='0 0 24 24'
                        stroke='currentColor'
                      >
                        <path
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          strokeWidth={2}
                          d='M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z'
                        />
                        <path
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          strokeWidth={2}
                          d='M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
                        />
                      </svg>
                    </div>
                  </div>
                )}

                {/* Show processing indicator */}
                {item.processingStatus === 'processing' && (
                  <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 text-white'>
                    <div className='text-center'>
                      <svg
                        className='animate-spin h-6 w-6 mx-auto mb-2'
                        xmlns='http://www.w3.org/2000/svg'
                        fill='none'
                        viewBox='0 0 24 24'
                      >
                        <circle
                          className='opacity-25'
                          cx='12'
                          cy='12'
                          r='10'
                          stroke='currentColor'
                          strokeWidth='4'
                        ></circle>
                        <path
                          className='opacity-75'
                          fill='currentColor'
                          d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'
                        ></path>
                      </svg>
                      <p>Processing...</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Display caption if available */}
              {item.caption && (
                <div className='absolute bottom-0 left-0 right-0 p-2 bg-black bg-opacity-50 text-white text-sm truncate'>
                  {item.caption}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <>
            {[...Array(4)].map((_, i) => (
              <div
                key={`loading-${i}`}
                className='aspect-video bg-gray-200 animate-pulse rounded-lg'
              />
            ))}
          </>
        )}
      </div>

      {/* Media Modal */}
      {isModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className='fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-80'
            onClick={closeModal}
          >
            <div
              className='relative max-w-7xl w-full max-h-screen p-4'
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close button */}
              <button
                className='absolute top-0 right-0 z-10 m-4 p-2 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70'
                onClick={closeModal}
              >
                <svg
                  xmlns='http://www.w3.org/2000/svg'
                  className='h-6 w-6'
                  fill='none'
                  viewBox='0 0 24 24'
                  stroke='currentColor'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M6 18L18 6M6 6l12 12'
                  />
                </svg>
              </button>

              {/* Navigation buttons */}
              <button
                className='absolute left-0 top-1/2 transform -translate-y-1/2 p-2 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70 m-4'
                onClick={(e) => {
                  e.stopPropagation();
                  navigateMedia('prev');
                }}
              >
                <svg
                  xmlns='http://www.w3.org/2000/svg'
                  className='h-6 w-6'
                  fill='none'
                  viewBox='0 0 24 24'
                  stroke='currentColor'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M15 19l-7-7 7-7'
                  />
                </svg>
              </button>

              <button
                className='absolute right-0 top-1/2 transform -translate-y-1/2 p-2 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70 m-4'
                onClick={(e) => {
                  e.stopPropagation();
                  navigateMedia('next');
                }}
              >
                <svg
                  xmlns='http://www.w3.org/2000/svg'
                  className='h-6 w-6'
                  fill='none'
                  viewBox='0 0 24 24'
                  stroke='currentColor'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M9 5l7 7-7 7'
                  />
                </svg>
              </button>

              {/* Media content */}
              <div className='h-full flex items-center justify-center'>
                {selectedMedia?.mediaType === 'image' ? (
                  <div className='relative w-full max-h-[80vh]'>
                    <Image
                      src={getMediaSource(selectedMedia, true)}
                      alt={selectedMedia.originalFileName || 'Memory image'}
                      width={800}
                      height={600}
                      className='mx-auto max-h-[80vh] object-contain'
                      onError={(e) => {
                        // Replace broken image with inline SVG placeholder
                        const img = e.target as HTMLImageElement;
                        img.src = getPlaceholderDataUrl();
                        img.onerror = null; // Prevent infinite loop
                      }}
                    />
                  </div>
                ) : selectedMedia?.mediaType === 'video' ? (
                  <div className='relative w-full max-h-[80vh]'>
                    <video
                      controls
                      autoPlay
                      className='mx-auto max-h-[80vh] max-w-full'
                      src={getMediaSource(selectedMedia, true)}
                      poster={
                        selectedMedia.thumbnailKey
                          ? getCloudFrontUrl(selectedMedia.thumbnailKey)
                          : (clientThumbnails.get(selectedMedia.uuid) || selectedMedia.clientThumbnail)?.dataUrl || getVideoPlaceholderDataUrl()
                      }
                      onError={() => {
                        // For videos, we can show an error message
                        console.warn(`Video not found: ${selectedMedia.s3Key}`);
                      }}
                    >
                      Your browser does not support the video tag.
                    </video>
                  </div>
                ) : null}
              </div>

              {/* Caption/details */}
              {selectedMedia && (
                <div className='bg-black bg-opacity-70 text-white p-4 mt-2 rounded'>
                  {selectedMedia.caption ? (
                    <p>{selectedMedia.caption}</p>
                  ) : (
                    <p className='text-gray-400'>
                      {selectedMedia.originalFileName || 'No caption'}
                    </p>
                  )}
                  {selectedMedia.mediaType === 'video' &&
                    selectedMedia.duration && (
                      <p className='text-sm text-gray-300 mt-1'>
                        Duration: {Math.floor(selectedMedia.duration / 60)}:
                        {(Math.floor(selectedMedia.duration) % 60)
                          .toString()
                          .padStart(2, '0')}
                      </p>
                    )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
