'use client';

import { useState, useEffect, useRef } from 'react';
import MediaDisplay from '@/app/components/media-display/media-display';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { createPortal } from 'react-dom';
import Image from 'next/image';

interface MediaGalleryClientProps {
  initialItems: MediaRecord[];
  memorialId: string;
  hasMore: boolean;
}

export default function MediaGalleryClient({
  initialItems,
  memorialId,
  hasMore: initialHasMore,
}: MediaGalleryClientProps) {
  const [items, setItems] = useState<MediaRecord[]>(initialItems);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaRecord | null>(null);
  const [lastKey, setLastKey] = useState<any | undefined>(undefined);
  const observer = useRef<IntersectionObserver | null>(null);
  const lastItemRef = useRef<HTMLDivElement | null>(null);

  // Modal management
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleMediaClick = (media: MediaRecord) => {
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

  const navigateMedia = (direction: 'prev' | 'next') => {
    if (!selectedMedia) return;

    const currentIndex = items.findIndex(
      (item) => item.mediaId === selectedMedia.mediaId
    );
    if (currentIndex === -1) return;

    let newIndex;
    if (direction === 'next') {
      newIndex = (currentIndex + 1) % items.length;
    } else {
      newIndex = (currentIndex - 1 + items.length) % items.length;
    }

    setSelectedMedia(items[newIndex]);
  };

  // Fetch more items
  const fetchMoreItems = async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      const response = await fetch(
        `/api/media/list/${memorialId}?lastKey=${encodeURIComponent(
          JSON.stringify(lastKey)
        )}`
      );
      if (!response.ok) throw new Error('Failed to fetch more items');

      const data = await response.json();
      setItems((prevItems) => [...prevItems, ...data.items]);
      setLastKey(data.lastKey);
      setHasMore(!!data.lastKey);
    } catch (error) {
      console.error('Error fetching more items:', error);
    } finally {
      setLoading(false);
    }
  };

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
  }, [loading, hasMore, lastItemRef.current]);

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
  }, [isModalOpen, selectedMedia]);

  // Helper function to get the appropriate media source
  const getMediaSource = (media: MediaRecord, useProcessed = true) => {
    if (media.mediaType === 'image' || (useProcessed && media.processingStatus === 'completed')) {
      return `/api/media/${
        useProcessed && media.processingStatus === 'completed'
          ? media.processedKey
          : media.s3Key
      }`;
    }
    return `/api/media/${media.s3Key}`;
  };

  // Helper function to get thumbnail for a media item
  const getThumbnailSource = (media: MediaRecord) => {
    if (media.mediaType === 'image') {
      return getMediaSource(media);
    }
    
    // Use the thumbnail for videos if available
    if (media.thumbnailKey) {
      return `/api/media/${media.thumbnailKey}`;
    }
    
    // Fallback to a generic video thumbnail
    return '/video-placeholder.jpg';
  };

  return (
    <>
      <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'>
        {items.map((item, index) => {
          // Determine if this is the last item
          const isLastItem = index === items.length - 1;
          
          return (
            <div
              key={item.mediaId}
              ref={isLastItem ? lastItemRef : null}
              className='aspect-video relative rounded-lg overflow-hidden cursor-pointer transform transition-transform hover:scale-[1.02] shadow-sm hover:shadow-md border border-gray-200'
              onClick={() => handleMediaClick(item)}
            >
              <div className='w-full h-full bg-gray-100'>
                <img
                  src={getThumbnailSource(item)}
                  alt={item.caption || item.originalFileName || 'Media'}
                  className='w-full h-full object-cover'
                />
                
                {/* Show video icon for videos */}
                {item.mediaType === 'video' && (
                  <div className='absolute inset-0 flex items-center justify-center'>
                    <div className='bg-black bg-opacity-30 rounded-full p-3'>
                      <svg 
                        xmlns="http://www.w3.org/2000/svg" 
                        className="h-8 w-8 text-white" 
                        fill="none" 
                        viewBox="0 0 24 24" 
                        stroke="currentColor"
                      >
                        <path 
                          strokeLinecap="round" 
                          strokeLinejoin="round" 
                          strokeWidth={2} 
                          d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" 
                        />
                        <path 
                          strokeLinecap="round" 
                          strokeLinejoin="round" 
                          strokeWidth={2} 
                          d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" 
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
                        className="animate-spin h-6 w-6 mx-auto mb-2" 
                        xmlns="http://www.w3.org/2000/svg" 
                        fill="none" 
                        viewBox="0 0 24 24"
                      >
                        <circle 
                          className="opacity-25" 
                          cx="12" 
                          cy="12" 
                          r="10" 
                          stroke="currentColor" 
                          strokeWidth="4"
                        ></circle>
                        <path 
                          className="opacity-75" 
                          fill="currentColor" 
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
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
      {isModalOpen && typeof document !== 'undefined' && createPortal(
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-80' onClick={closeModal}>
          <div className='relative max-w-7xl w-full max-h-screen p-4' onClick={e => e.stopPropagation()}>
            {/* Close button */}
            <button 
              className='absolute top-0 right-0 z-10 m-4 p-2 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70'
              onClick={closeModal}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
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
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            
            <button 
              className='absolute right-0 top-1/2 transform -translate-y-1/2 p-2 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70 m-4'
              onClick={(e) => {
                e.stopPropagation();
                navigateMedia('next');
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            {/* Media content */}
            <div className='h-full flex items-center justify-center'>
              {selectedMedia?.mediaType === 'image' ? (
                <div className='relative w-full max-h-[80vh]'>
                  <img
                    src={getMediaSource(selectedMedia, true)}
                    alt={selectedMedia.originalFileName || 'Memory image'}
                    className='mx-auto max-h-[80vh] object-contain'
                  />
                </div>
              ) : selectedMedia?.mediaType === 'video' ? (
                <div className='relative w-full max-h-[80vh]'>
                  <video
                    controls
                    autoPlay
                    className='mx-auto max-h-[80vh] max-w-full'
                    src={getMediaSource(selectedMedia, true)}
                    poster={selectedMedia.thumbnailKey ? `/api/media/${selectedMedia.thumbnailKey}` : undefined}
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
                  <p className="text-gray-400">{selectedMedia.originalFileName || 'No caption'}</p>
                )}
                {selectedMedia.mediaType === 'video' && selectedMedia.duration && (
                  <p className="text-sm text-gray-300 mt-1">
                    Duration: {Math.floor(selectedMedia.duration / 60)}:{(Math.floor(selectedMedia.duration) % 60).toString().padStart(2, '0')}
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
