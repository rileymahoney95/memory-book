'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { MediaRecordWithSocial } from '@/lib/dynamo/types/media-with-social';
import { CommentRecord } from '@/lib/dynamo/types/comment.record';
import { LikeRecord } from '@/lib/dynamo/types/like.record';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { DeleteConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { useRouter } from 'next/navigation';
import { getCloudFrontUrl } from '@/lib/cloudfront-utils';
import { MemoryCardSocial } from '@/components/social/memory-card-social';
import { LikeButton } from '@/components/social/like-button';
import { SocialStats } from '@/components/social/social-stats';
import { CommentsSection } from '@/components/social/comments-section';
import {
  useTextContentFromDB,
  getTextPreview as getTextPreviewDB,
  invalidateTextContentCache,
} from '@/hooks/use-text-content-db';
import { MediaEditModal } from '@/components/media/media-edit-modal';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';
import { MediaUpdateInput } from '@/lib/validation/media-schemas';
import { useToast } from '@/hooks/use-toast';
import { retryMediaOperation, classifyError } from '@/lib/utils/retry';
import {
  canEditMedia,
  canDeleteMedia,
} from '@/lib/permissions/media-permissions-client';
import { VideoThumbnailResult } from '@/lib/utils/video-thumbnail';

interface TextMemoryPreviewProps {
  memory: Memory;
}

const TextMemoryPreview: React.FC<TextMemoryPreviewProps> = ({ memory }) => {
  // First try to use content from memory object (optimistic updates)
  const hasMemoryContent = memory.type === 'text' && !!memory.content;

  const {
    content: hookContent,
    loading,
    error,
  } = useTextContentFromDB(
    memory.memorialId,
    memory.id,
    { enabled: memory.type === 'text' && !hasMemoryContent } // Only use hook as fallback
  );

  // Use memory content if available, otherwise use hook content
  const content = hasMemoryContent ? memory.content : hookContent;

  if (!hasMemoryContent && loading) {
    return (
      <div className='flex items-center justify-center h-full'>
        <div className='text-center'>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (!hasMemoryContent && error) {
    return (
      <div className='flex items-center justify-center h-full'>
        <div className='text-center'>
          <p>Error loading text</p>
        </div>
      </div>
    );
  }

  const preview = getTextPreviewDB(content || null);

  return (
    <div className='flex items-center justify-center h-full p-4'>
      <div className='w-full'>
        {preview ? (
          <div>
            <p>{preview}</p>
          </div>
        ) : (
          <div className='text-center'>
            <p>No content</p>
          </div>
        )}
      </div>
    </div>
  );
};

const TextMemoryModal: React.FC<TextMemoryPreviewProps> = ({ memory }) => {
  const { content, loading, error, wordCount, characterCount, lastEditedAt } =
    useTextContentFromDB(memory.memorialId, memory.id, {
      enabled: memory.type === 'text',
    });

  if (loading) {
    return (
      <div className='text-center p-8'>
        <p>Loading story...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className='text-center p-8'>
        <p>Unable to load story</p>
      </div>
    );
  }

  return (
    <div className='p-8 max-w-4xl mx-auto'>
      <div className='max-h-96 overflow-y-auto'>
        <div className='whitespace-pre-wrap'>
          {content || 'No content available'}
        </div>
      </div>
      {content && (
        <div className='mt-4 text-sm text-gray-500 border-t pt-4'>
          <span>
            {wordCount} words • {characterCount} characters
          </span>
          {lastEditedAt && (
            <span className='ml-4'>
              Last edited: {new Date(lastEditedAt).toLocaleDateString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

interface Memory {
  id: string;
  type: 'image' | 'video' | 'audio' | 'text';
  content?: string;
  caption?: string;
  author: {
    name: string;
    avatar?: string;
    relationship?: string;
  };
  date: string;
  likes: number;
  comments: number;
  userHasLiked?: boolean;
  recentComments?: CommentRecord[];
  recentLikes?: LikeRecord[];
  thumbnail?: string;
  duration?: number;
  s3Key: string;
  processedKey?: string;
  thumbnailKey?: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  originalFileName?: string;
  memorialId: string;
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

interface ThemedMemoryWallProps {
  initialItems: MediaRecordWithSocial[];
  memorialId: string;
  hasMore: boolean;
  initialLastKey?: Record<string, unknown> | string;
  isOwner: boolean;
  currentUserId?: string;
  memorial: MemorialRecord;
}

// Convert function outside component to avoid recreating on every render
const convertMediaRecordToMemory = (
  record: MediaRecordWithSocial,
  memorialId: string
): Memory => {
  // Format contributor name properly, handling undefined values
  const getContributorName = () => {
    const firstName = record.contributorFirstName?.trim();
    const lastName = record.contributorLastName?.trim();

    if (!firstName && !lastName) {
      return 'Anonymous';
    }

    if (firstName && lastName) {
      return `${firstName} ${lastName.charAt(0)}.`;
    }

    return firstName || lastName || 'Anonymous';
  };

  // Social data is now directly available from MediaRecordWithSocial
  return {
    id: record.uuid,
    type: record.mediaType as 'image' | 'video' | 'audio' | 'text',
    content: record.textContent, // Map textContent from MediaRecord to content field
    caption: record.caption,
    author: {
      name: getContributorName(),
      relationship: 'Family',
    },
    date: new Date(record.createdAt).toLocaleDateString('en-US', {
      month: 'numeric',
      day: 'numeric',
      year: 'numeric',
    }),
    likes: record.likesCount,
    comments: record.commentsCount,
    userHasLiked: record.userHasLiked,
    recentComments: record.recentComments || [],
    recentLikes: record.recentLikes || [],
    s3Key: record.s3Key,
    processedKey: record.processedKey,
    thumbnailKey: record.thumbnailKey,
    processingStatus: record.processingStatus,
    originalFileName: record.originalFileName,
    duration: record.duration,
    memorialId: memorialId,
    clientThumbnail: record.clientThumbnail, // Client thumbnail from database
  };
};

// Helper functions for media source generation
const getMediaSource = (memory: Memory, useProcessed = true) => {
  if (
    memory.type === 'image' ||
    (useProcessed && memory.processingStatus === 'completed')
  ) {
    return getCloudFrontUrl(
      useProcessed && memory.processingStatus === 'completed' && memory.processedKey
        ? memory.processedKey
        : memory.s3Key
    );
  }
  return getCloudFrontUrl(memory.s3Key);
};

const getThumbnailSource = (memory: Memory) => {
  if (memory.type === 'image') {
    return getMediaSource(memory);
  }

  // For videos, prioritize server thumbnail over client thumbnail
  if (memory.type === 'video') {
    // Check for server-generated thumbnail first (higher quality)
    if (memory.thumbnailKey) {
      return getCloudFrontUrl(memory.thumbnailKey);
    }

    // Fall back to client thumbnail for immediate display
    if (memory.clientThumbnail) {
      return memory.clientThumbnail.dataUrl;
    }
  }

  // Fallback to video placeholder
  return getVideoPlaceholderDataUrl();
};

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

const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
};

export default function ThemedMemoryWall({
  initialItems,
  memorialId,
  hasMore: initialHasMore,
  initialLastKey,
  isOwner,
  currentUserId,
  memorial,
}: ThemedMemoryWallProps) {
  const router = useRouter();
  const { toast } = useToast();

  // Keep both the original social data and converted memories
  const [originalRecords, setOriginalRecords] =
    useState<MediaRecordWithSocial[]>(initialItems);
  const [memories, setMemories] = useState<Memory[]>(
    initialItems.map((record) => convertMediaRecordToMemory(record, memorialId))
  );
  const [filteredMemories, setFilteredMemories] = useState<Memory[]>(memories);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [lastKey, setLastKey] = useState<Record<string, unknown> | string | undefined>(initialLastKey);
  const [clientThumbnails, setClientThumbnails] = useState<Map<string, VideoThumbnailResult>>(new Map());
  
  // Effect to handle server thumbnail updates and processing status changes
  useEffect(() => {
    originalRecords.forEach(record => {
      if (record.mediaType === 'video') {
        // If server thumbnail is now available, client thumbnail can be removed
        if (record.thumbnailKey && clientThumbnails.has(record.uuid)) {
          console.log(`Server thumbnail ready for ${record.uuid}, removing client thumbnail`);
          setClientThumbnails(prev => {
            const newMap = new Map(prev);
            newMap.delete(record.uuid);
            return newMap;
          });
        }
        
        // If server processing failed, keep client thumbnail
        if (record.processingStatus === 'failed' && clientThumbnails.has(record.uuid)) {
          console.warn(`Server thumbnail generation failed for ${record.uuid}, keeping client thumbnail`);
        }
      }
    });
  }, [originalRecords, clientThumbnails]);

  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [activeFilter, setActiveFilter] = useState<
    'All' | 'Photos' | 'Videos' | 'Stories' | 'Audio'
  >('All');
  const [deletingMemories, setDeletingMemories] = useState<Set<string>>(
    new Set()
  );
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [memoryToDelete, setMemoryToDelete] = useState<Memory | null>(null);
  const [commentsModalOpen, setCommentsModalOpen] = useState<string | null>(
    null
  );
  const [commentsModalClosing, setCommentsModalClosing] = useState(false);
  const [modalComments, setModalComments] = useState<CommentRecord[]>([]);
  // const [socialErrors, setSocialErrors] = useState<Record<string, string>>({});

  // Edit modal state
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [updatingMemories, setUpdatingMemories] = useState<Set<string>>(
    new Set()
  );

  // Helper function to handle social data updates
  const handleSocialUpdate = useCallback(
    (
      mediaId: string,
      updates: Partial<{
        likesCount: number;
        commentsCount: number;
        userHasLiked: boolean;
      }>
    ) => {
      // Update the converted memories
      setMemories((prev) =>
        prev.map((memory) =>
          memory.id === mediaId
            ? {
                ...memory,
                likes: updates.likesCount ?? memory.likes,
                comments: updates.commentsCount ?? memory.comments,
                userHasLiked: updates.userHasLiked ?? memory.userHasLiked,
              }
            : memory
        )
      );

      // Update the original records to maintain consistency
      setOriginalRecords((prev) =>
        prev.map((record) =>
          record.uuid === mediaId
            ? {
                ...record,
                likesCount: updates.likesCount ?? record.likesCount,
                commentsCount: updates.commentsCount ?? record.commentsCount,
                userHasLiked: updates.userHasLiked ?? record.userHasLiked,
              }
            : record
        )
      );
    },
    []
  ); // Empty dependency array since we're using functional updates

  const observer = useRef<IntersectionObserver | null>(null);
  const lastItemRef = useRef<HTMLDivElement | null>(null);

  const fetchMoreItems = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      let url = `/api/media/list/${memorialId}?includeSocial=true&includeRecentComments=true`;
      if (lastKey !== undefined && lastKey !== null) {
        url += `&lastKey=${encodeURIComponent(JSON.stringify(lastKey))}`;
      }

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch more items');

      const data = await response.json();
      // Handle the new API response structure with social data
      const newRecords: MediaRecordWithSocial[] = data.items;
      const newMemories = newRecords.map((record) =>
        convertMediaRecordToMemory(record, memorialId)
      );

      // Use functional updates to avoid dependency on current state
      setOriginalRecords((prev) => {
        const existingIds = new Set(prev.map((record) => record.uuid));
        const uniqueNewRecords = newRecords.filter(
          (record) => !existingIds.has(record.uuid)
        );
        return [...prev, ...uniqueNewRecords];
      });

      setMemories((prev) => {
        const existingIds = new Set(prev.map((memory) => memory.id));
        const uniqueNewMemories = newMemories.filter(
          (memory: Memory) => !existingIds.has(memory.id)
        );
        return [...prev, ...uniqueNewMemories];
      });

      setLastKey(data.lastKey);
      setHasMore(!!data.lastKey);
    } catch (error) {
      console.error('Error fetching more items:', error);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, lastKey, memorialId]);

  useEffect(() => {
    if (loading) return;

    if (observer.current) observer.current.disconnect();

    observer.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore) {
        fetchMoreItems();
      }
    });

    return () => {
      if (observer.current) {
        observer.current.disconnect();
      }
    };
  }, [loading, hasMore, fetchMoreItems]);

  // Separate effect to handle ref changes
  useEffect(() => {
    if (observer.current && lastItemRef.current) {
      observer.current.observe(lastItemRef.current);
    }
  }, [filteredMemories.length]); // Only re-observe when items change

  useEffect(() => {
    let filtered = memories;

    // Search functionality is currently disabled
    // if (searchQuery) {
    //   filtered = filtered.filter(
    //     (memory) =>
    //       memory.caption?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    //       memory.author.name
    //         .toLowerCase()
    //         .includes(searchQuery.toLowerCase()) ||
    //       memory.originalFileName
    //         ?.toLowerCase()
    //         .includes(searchQuery.toLowerCase())
    //   );
    // }

    if (activeFilter !== 'All') {
      const typeMap = {
        Photos: 'image',
        Videos: 'video',
        Stories: 'text',
        Audio: 'audio',
      };
      filtered = filtered.filter(
        (memory) => memory.type === typeMap[activeFilter]
      );
    }

    setFilteredMemories(filtered);
  }, [memories, activeFilter]);

  const handleMemoryClick = useCallback((memory: Memory) => {
    setSelectedMemory(memory);
    setIsModalOpen(true);
    document.body.style.overflow = 'hidden';
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedMemory(null);
    document.body.style.overflow = 'auto';
  }, []);

  const navigateMemory = useCallback(
    (direction: 'prev' | 'next') => {
      if (!selectedMemory) return;

      const currentIndex = filteredMemories.findIndex(
        (memory) => memory.id === selectedMemory.id
      );
      if (currentIndex === -1) return;

      let newIndex;
      if (direction === 'next') {
        newIndex = (currentIndex + 1) % filteredMemories.length;
      } else {
        newIndex =
          (currentIndex - 1 + filteredMemories.length) %
          filteredMemories.length;
      }

      setSelectedMemory(filteredMemories[newIndex]);
    },
    [selectedMemory, filteredMemories]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isModalOpen) return;

      if (e.key === 'Escape') {
        closeModal();
      } else if (e.key === 'ArrowRight') {
        navigateMemory('next');
      } else if (e.key === 'ArrowLeft') {
        navigateMemory('prev');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen, closeModal, navigateMemory]);

  // Using imported CloudFront utility

  const getMediaSource = (memory: Memory, useProcessed = true) => {
    if (
      memory.type === 'image' ||
      (useProcessed && memory.processingStatus === 'completed')
    ) {
      return getCloudFrontUrl(
        useProcessed && memory.processedKey ? memory.processedKey : memory.s3Key
      );
    }
    return getCloudFrontUrl(memory.s3Key);
  };

  const getThumbnailSource = (memory: Memory) => {
    if (memory.type === 'image') {
      return getMediaSource(memory);
    }

    // For videos, prioritize server thumbnail over client thumbnail
    if (memory.type === 'video') {
      // Check for server-generated thumbnail first (higher quality)
      if (memory.thumbnailKey) {
        return getCloudFrontUrl(memory.thumbnailKey);
      }

      // Fall back to client thumbnail for immediate display
      if (memory.clientThumbnail) {
        return memory.clientThumbnail.dataUrl;
      }
    }

    return getVideoPlaceholderDataUrl();
  };

  const getPlaceholderDataUrl = () => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
        <rect width="300" height="200" fill="#f8f9fa"/>
        <g fill="#9ca3af">
          <rect x="30" y="30" width="240" height="140" rx="8" fill="none" stroke="#d1d5db" stroke-width="2"/>
          <circle cx="80" cy="80" r="12"/>
          <path d="M40 150 L90 100 L140 150 L190 80 L260 140 L260 160 L40 160 Z"/>
        </g>
        <text x="150" y="185" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#6b7280">
          Image not found
        </text>
      </svg>
    `;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  };

  const getVideoPlaceholderDataUrl = () => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
        <rect width="300" height="200" fill="#1f2937"/>
        <g fill="#9ca3af">
          <circle cx="150" cy="100" r="30" fill="#374151"/>
          <path d="M135 85 L165 100 L135 115 Z" fill="#9ca3af"/>
        </g>
      </svg>
    `;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  };

  // const getMemoryTypeIcon = (type: string) => {
  //   const iconClass = 'w-4 h-4 text-gray-600';
  //   switch (type) {
  //     case 'image':
  //       return (
  //         <svg
  //           className={iconClass}
  //           fill='none'
  //           stroke='currentColor'
  //           viewBox='0 0 24 24'
  //         >
  //           <path
  //             strokeLinecap='round'
  //             strokeLinejoin='round'
  //             strokeWidth={2}
  //             d='M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z'
  //           />
  //         </svg>
  //       );
  //     case 'video':
  //       return (
  //         <svg
  //           className={iconClass}
  //           fill='none'
  //           stroke='currentColor'
  //           viewBox='0 0 24 24'
  //         >
  //           <path
  //             strokeLinecap='round'
  //             strokeLinejoin='round'
  //             strokeWidth={2}
  //             d='M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z'
  //           />
  //         </svg>
  //       );
  //     case 'audio':
  //       return (
  //         <svg
  //           className={iconClass}
  //           fill='none'
  //           stroke='currentColor'
  //           viewBox='0 0 24 24'
  //         >
  //           <path
  //             strokeLinecap='round'
  //             strokeLinejoin='round'
  //             strokeWidth={2}
  //             d='M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z'
  //           />
  //         </svg>
  //       );
  //     default:
  //       return (
  //         <svg
  //           className={iconClass}
  //           fill='none'
  //           stroke='currentColor'
  //           viewBox='0 0 24 24'
  //         >
  //           <path
  //             strokeLinecap='round'
  //             strokeLinejoin='round'
  //             strokeWidth={2}
  //             d='M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'
  //           />
  //         </svg>
  //       );
  //   }
  // };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const openDeleteDialog = useCallback(
    (memory: Memory) => {
      if (!isOwner) return;
      setMemoryToDelete(memory);
      setDeleteDialogOpen(true);
    },
    [isOwner]
  );

  const closeDeleteDialog = useCallback(() => {
    setDeleteDialogOpen(false);
    setMemoryToDelete(null);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!memoryToDelete) return;

    setDeletingMemories((prev) => new Set([...prev, memoryToDelete.id]));

    try {
      // Use retry mechanism for delete operation
      await retryMediaOperation(async () => {
        const deleteUrl = `/api/media/${memorialId}/${memoryToDelete.id}/delete`;

        const response = await fetch(deleteUrl, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const error = new Error(
            errorData.error ||
              `HTTP ${response.status}: Failed to delete memory`
          );
          (error as Error & { status: number }).status = response.status;
          throw error;
        }

        return response.json();
      }, 'delete');

      // Remove the memory from both local states
      setMemories((prev) => prev.filter((m) => m.id !== memoryToDelete.id));
      setOriginalRecords((prev) =>
        prev.filter((r) => r.uuid !== memoryToDelete.id)
      );

      closeDeleteDialog();

      // Show success toast
      toast({
        title: 'Memory deleted successfully',
        description: 'The memory has been removed from the memorial.',
      });
    } catch (error) {
      console.error('Error deleting memory:', error);

      // Enhanced error handling with classification
      const errorContext = classifyError(
        error instanceof Error ? error : new Error('Unknown error'),
        'delete memory'
      );

      toast({
        variant: 'destructive',
        title: 'Failed to delete memory',
        description: errorContext.userMessage,
        action: errorContext.canRetry ? (
          <button
            onClick={() => confirmDelete()}
            className='inline-flex h-8 shrink-0 items-center justify-center rounded-md bg-transparent px-3 text-sm font-medium ring-offset-background transition-colors hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50'
          >
            Retry
          </button>
        ) : undefined,
      });
    } finally {
      setDeletingMemories((prev) => {
        const newSet = new Set(prev);
        newSet.delete(memoryToDelete.id);
        return newSet;
      });
    }
  }, [memoryToDelete, memorialId, closeDeleteDialog, toast]);

  // Stable callback handler for likes to prevent infinite loops
  const handleLikeCountChange = useCallback(
    (mediaId: string, newCount: number) => {
      handleSocialUpdate(mediaId, { likesCount: newCount });
    },
    [handleSocialUpdate]
  );

  // Handle comment count changes to keep the main page data fresh
  const handleCommentsCountChange = useCallback(
    (mediaId: string, newCount: number) => {
      handleSocialUpdate(mediaId, { commentsCount: newCount });
    },
    [handleSocialUpdate]
  );

  // Enhanced handler for comments modal that updates both count and comments data
  const handleCommentsModalCountChange = useCallback(
    (newCount: number, newComments?: CommentRecord[]) => {
      if (commentsModalOpen) {
        handleCommentsCountChange(commentsModalOpen, newCount);

        // Update the shared modal comments state
        if (newComments) {
          setModalComments(newComments);
        }

        // Update the original records with fresh comment data if provided
        if (newComments) {
          setOriginalRecords((prev) =>
            prev.map((record) =>
              record.uuid === commentsModalOpen
                ? {
                    ...record,
                    recentComments: newComments.slice(0, 3), // Keep only first 3 for preview
                    commentsCount: newCount,
                    // Store full comments for modal use
                    allComments: newComments,
                  }
                : record
            )
          );
        }
      }
    },
    [commentsModalOpen, handleCommentsCountChange]
  );

  // When comments modal opens, initialize the modal comments
  const handleCommentsModalOpen = useCallback(
    async (mediaId: string) => {
      const record = originalRecords.find((r) => r.uuid === mediaId);

      // Start with existing comments (recent preview)
      setModalComments(record?.recentComments || []);
      setCommentsModalOpen(mediaId);

      // Load full comments list for the modal
      try {
        const response = await fetch(
          `/api/comments/${memorialId}/${mediaId}?limit=50&sortOrder=desc`
        );
        if (response.ok) {
          const data = await response.json();
          setModalComments(data.comments || []);
        }
      } catch (error) {
        console.error('Failed to load comments for modal:', error);
        // Keep the existing recent comments if loading fails
      }
    },
    [originalRecords, memorialId]
  );

  // When comments modal closes, clean up modal state
  const handleCommentsModalClose = useCallback(() => {
    setCommentsModalClosing(true);
    // Wait for animation to complete before actually closing
    setTimeout(() => {
      setCommentsModalOpen(null);
      setCommentsModalClosing(false);
      setModalComments([]); // Clean up shared state
    }, 300); // Match the CSS animation duration
  }, []);

  // Edit memory handlers
  const handleEditMemory = useCallback((memory: Memory) => {
    setEditingMemory(memory);
    setIsEditModalOpen(true);
  }, []);

  const handleSaveMemory = useCallback(
    async (updateData: MediaUpdateInput) => {
      if (!editingMemory) return;

      const originalMemory = editingMemory;
      const originalRecord = originalRecords.find(
        (r) => r.uuid === editingMemory.id
      );

      // Add to updating set
      setUpdatingMemories((prev) => new Set([...prev, editingMemory.id]));

      try {
        // OPTIMISTIC UPDATE: Update UI immediately
        const optimisticUpdatedRecord = {
          ...originalRecord,
          ...updateData,
          updatedAt: new Date().toISOString(),
        } as MediaRecordWithSocial;

        const optimisticUpdatedMemory = convertMediaRecordToMemory(
          optimisticUpdatedRecord,
          memorialId
        );

        // Update local state optimistically
        setMemories((prev) => {
          const updated = prev.map((memory) =>
            memory.id === editingMemory.id ? optimisticUpdatedMemory : memory
          );
          return updated;
        });

        setOriginalRecords((prev) => {
          const updated = prev.map((record) =>
            record.uuid === editingMemory.id ? optimisticUpdatedRecord : record
          );
          return updated;
        });

        // Make API call with retry mechanism
        const result = await retryMediaOperation(async () => {
          const response = await fetch(
            `/api/media/${memorialId}/${editingMemory.id}`,
            {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(updateData),
            }
          );

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const error = new Error(
              errorData.message ||
                `HTTP ${response.status}: Failed to update memory`
            );
            (error as Error & { status: number }).status = response.status;
            throw error;
          }

          return response.json();
        }, 'update');

        const serverUpdatedMedia = result.media;

        // Update with server response (in case server made additional changes)
        const finalUpdatedRecord = {
          ...originalRecord,
          ...serverUpdatedMedia,
        } as MediaRecordWithSocial;

        const finalUpdatedMemory = convertMediaRecordToMemory(
          finalUpdatedRecord,
          memorialId
        );

        // Update with final server data
        setMemories((prev) => {
          const updated = prev.map((memory) =>
            memory.id === editingMemory.id ? finalUpdatedMemory : memory
          );
          return updated;
        });

        setOriginalRecords((prev) => {
          const updated = prev.map((record) =>
            record.uuid === editingMemory.id ? finalUpdatedRecord : record
          );
          return updated;
        });

        // If this was a text memory update, invalidate the text content cache
        if (
          updateData.textContent !== undefined &&
          finalUpdatedRecord.mediaType === 'text'
        ) {
          invalidateTextContentCache(memorialId, editingMemory.id);
        }

        // Show success toast
        toast({
          title: 'Memory updated successfully',
          description: 'Your changes have been saved.',
        });
      } catch (error) {
        // ROLLBACK: Restore original state on failure
        setMemories((prev) =>
          prev.map((memory) =>
            memory.id === editingMemory.id ? originalMemory : memory
          )
        );

        setOriginalRecords((prev) =>
          prev.map((record) =>
            record.uuid === editingMemory.id ? originalRecord || record : record
          )
        );

        // Enhanced error handling with classification
        const errorContext = classifyError(
          error instanceof Error ? error : new Error('Unknown error'),
          'update memory'
        );

        toast({
          variant: 'destructive',
          title: 'Failed to update memory',
          description: errorContext.userMessage,
          action: errorContext.canRetry ? (
            <button
              onClick={() => handleSaveMemory(updateData)}
              className='inline-flex h-8 shrink-0 items-center justify-center rounded-md bg-transparent px-3 text-sm font-medium ring-offset-background transition-colors hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50'
            >
              Retry
            </button>
          ) : undefined,
        });

        throw error; // Re-throw so modal can handle loading state
      } finally {
        // Remove from updating set
        setUpdatingMemories((prev) => {
          const newSet = new Set(prev);
          newSet.delete(editingMemory.id);
          return newSet;
        });
      }
    },
    [editingMemory, originalRecords, memorialId, toast]
  );

  const handleCloseEditModal = useCallback(() => {
    setIsEditModalOpen(false);
    setEditingMemory(null);
  }, []);

  const renderMemoryCard = (memory: Memory, index: number) => {
    const isLastItem = index === filteredMemories.length - 1;

    return (
      <div
        key={memory.id}
        ref={isLastItem ? lastItemRef : null}
        className='bg-white rounded-xl shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden cursor-pointer transform hover:scale-[1.02] border border-gray-100 group'
      >
        {/* Media Container with fixed aspect ratio */}
        <div
          className='relative w-full h-48'
          onClick={() => handleMemoryClick(memory)}
        >
          {memory.type === 'image' || memory.type === 'video' ? (
            <>
              <Image
                src={getThumbnailSource(memory)}
                alt={memory.caption || memory.originalFileName || 'Memory'}
                fill
                className='object-cover'
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  const currentSrc = img.src;
                  
                  // Enhanced error handling for thumbnail loading with proper cascade
                  // If this was a server thumbnail that failed, try client thumbnail
                  if ((currentSrc.includes('cloudfront') || currentSrc.includes('s3')) && 
                      !currentSrc.startsWith('data:')) {
                    if (memory.clientThumbnail) {
                      console.log(`Server thumbnail failed for ${memory.id}, falling back to client thumbnail`);
                      img.src = memory.clientThumbnail.dataUrl;
                      return;
                    }
                  }
                  
                  // If client thumbnail failed or no client thumbnail available, use placeholder
                  console.log(`Using placeholder for ${memory.id}`);
                  img.src = memory.type === 'video' ? getVideoPlaceholderDataUrl() : getPlaceholderDataUrl();
                  img.onerror = null; // Prevent infinite loop
                }}
              />

              {memory.type === 'video' && (
                <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-20 group-hover:bg-opacity-30 transition-all duration-300'>
                  <div className='bg-white bg-opacity-90 rounded-full p-3 shadow-lg group-hover:scale-110 transition-transform duration-300'>
                    <svg
                      className='h-6 w-6 text-gray-700'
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
                    </svg>
                  </div>
                </div>
              )}

              {memory.duration && (
                <div className='absolute bottom-2 right-2 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded-md font-medium'>
                  {formatDuration(memory.duration)}
                </div>
              )}
            </>
          ) : memory.type === 'audio' ? (
            <div className='flex items-center justify-center h-full bg-gradient-to-br from-orange-50 to-orange-100'>
              <div className='text-center'>
                <div className='bg-orange-500 rounded-full p-4 mx-auto mb-3 shadow-lg'>
                  <svg
                    className='h-6 w-6 text-white'
                    fill='none'
                    viewBox='0 0 24 24'
                    stroke='currentColor'
                  >
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth={2}
                      d='M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z'
                    />
                  </svg>
                </div>
                <p className='text-orange-600 font-semibold text-sm'>
                  Audio Memory
                </p>
                {memory.duration && (
                  <p className='text-orange-500 text-xs mt-1'>
                    {formatDuration(memory.duration)}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <TextMemoryPreview memory={memory} />
          )}

          {memory.processingStatus === 'processing' && (
            <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-60'>
              <div className='text-center text-white'>
                <svg
                  className='animate-spin h-8 w-8 mx-auto mb-2'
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
                <p className='text-sm font-medium'>Processing...</p>
              </div>
            </div>
          )}

          {/* Updating Overlay */}
          {updatingMemories.has(memory.id) && (
            <div className='absolute inset-0 flex items-center justify-center bg-gradient-to-r from-orange-500/80 to-amber-500/80 backdrop-blur-sm'>
              <div className='text-center text-white'>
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
                <p className='text-sm font-medium'>Saving...</p>
              </div>
            </div>
          )}

          {/* Direct Edit/Delete Actions */}
          {currentUserId && !updatingMemories.has(memory.id) && (
            <div className='absolute top-2 right-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity'>
              <div className='flex items-center gap-2'>
                {(() => {
                  const mediaRecord = originalRecords.find(
                    (r) => r.uuid === memory.id
                  );

                  if (!mediaRecord) return null;

                  const canEdit = canEditMedia(
                    currentUserId,
                    mediaRecord,
                    memorial
                  );
                  const canDelete = canDeleteMedia(
                    currentUserId,
                    mediaRecord,
                    memorial
                  );

                  return (
                    <>
                      {/* Edit Icon */}
                      {canEdit && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditMemory(memory);
                          }}
                          className='p-2 bg-white/90 hover:bg-white rounded-full shadow-lg transition-all duration-200 hover:scale-110'
                          title='Edit memory'
                        >
                          <svg
                            className='w-4 h-4 text-gray-700'
                            fill='none'
                            stroke='currentColor'
                            viewBox='0 0 24 24'
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth={2}
                              d='M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'
                            />
                          </svg>
                        </button>
                      )}

                      {/* Delete Icon */}
                      {canDelete && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openDeleteDialog(memory);
                          }}
                          className='p-2 bg-white/90 hover:bg-red-50 rounded-full shadow-lg transition-all duration-200 hover:scale-110'
                          title='Delete memory'
                        >
                          <svg
                            className='w-4 h-4 text-red-600'
                            fill='none'
                            stroke='currentColor'
                            viewBox='0 0 24 24'
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth={2}
                              d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
                            />
                          </svg>
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Card Content */}
        <div className='p-4'>
          {memory.caption && (
            <p className='text-gray-800 font-medium mb-3 line-clamp-2 text-sm leading-relaxed'>
              {memory.caption}
            </p>
          )}

          <div className='flex items-center justify-between text-xs text-gray-500'>
            <div className='flex items-center space-x-2'>
              <div className='w-6 h-6 bg-gradient-to-br from-gray-400 to-gray-500 rounded-full flex items-center justify-center shadow-sm'>
                <span className='text-xs font-bold text-white'>
                  {memory.author.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className='flex flex-col'>
                <p className='font-semibold text-gray-700 text-xs'>
                  {memory.author.name || 'Anonymous'}
                </p>
                <p className='text-gray-500 text-xs'>{memory.date}</p>
              </div>
            </div>

            {(() => {
              const mediaRecord = originalRecords.find(
                (record) => record.uuid === memory.id
              );
              return mediaRecord ? (
                <MemoryCardSocial
                  media={mediaRecord}
                  memorialId={memorialId}
                  currentUserId={currentUserId}
                  onCommentsModalOpen={handleCommentsModalOpen}
                  compact
                />
              ) : null;
            })()}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className='min-h-screen'>
      <div className='max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-8'>
        {/* Header with Add Button, Search, and Filters */}
        <div className='mb-8'>
          {/* Top row: Add button and Search (desktop) / Stacked (mobile) */}
          <div className='flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-4'>
            {/* Add Memory Button */}
            <Button
              size='lg'
              className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shrink-0'
              onClick={() => {
                router.push(`/memorial/${memorialId}/memories/share`);
              }}
            >
              <svg
                className='w-5 h-5 mr-2'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M12 6v6m0 0v6m0-6h6m-6 0H6'
                />
              </svg>
              Add Memory
            </Button>

            {/* Filter Tabs */}
            <div className='flex flex-wrap gap-2'>
              {(['All', 'Photos', 'Videos', 'Stories', 'Audio'] as const).map(
                (filter) => (
                  <button
                    key={filter}
                    onClick={() => setActiveFilter(filter)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                      activeFilter === filter
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md transform scale-105'
                        : 'bg-white/90 text-gray-600 hover:bg-orange-50 border border-gray-200 hover:border-orange-200 shadow-sm'
                    }`}
                  >
                    {filter}
                  </button>
                )
              )}
            </div>

            {/* Search Bar */}
            {/* <div className='relative w-full lg:max-w-md'>
              <div className='absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none'>
                <svg
                  className='h-5 w-5 text-gray-400'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'
                  />
                </svg>
              </div>
              <input
                type='text'
                placeholder='Search memories...'
                className='block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white/90 backdrop-blur-sm shadow-sm text-sm'
                value={searchQuery}
                // onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div> */}
          </div>
        </div>

        {/* Memories Grid */}
        {filteredMemories.length === 0 ? (
          <div className='text-center py-16'>
            <div className='max-w-md mx-auto'>
              <div className='bg-gradient-to-br from-orange-100 to-amber-100 rounded-full p-8 w-32 h-32 mx-auto mb-6 shadow-lg'>
                <svg
                  className='w-16 h-16 text-orange-500 mx-auto'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z'
                  />
                </svg>
              </div>
              <h3 className='text-xl font-semibold text-gray-800 mb-3'>
                {activeFilter !== 'All'
                  ? 'No memories found'
                  : 'No memories yet'}
              </h3>
              <p className='text-gray-600 mb-8 leading-relaxed'>
                {activeFilter !== 'All'
                  ? "Try adjusting your filters to find what you're looking for"
                  : 'Start building this memory wall by sharing photos, videos, and stories'}
              </p>
              {activeFilter === 'All' && (
                <Link
                  href={`/memorial/${memorialId}/memories/share`}
                  className='inline-flex items-center px-6 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-lg hover:from-orange-600 hover:to-amber-600 transition-all duration-200 shadow-md hover:shadow-lg space-x-2 font-medium'
                >
                  <svg
                    className='w-5 h-5'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                  >
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth={2}
                      d='M12 6v6m0 0v6m0-6h6m-6 0H6'
                    />
                  </svg>
                  <span>Add First Memory</span>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'>
            {filteredMemories.map((memory, index) =>
              renderMemoryCard(memory, index)
            )}

            {/* Loading Skeleton */}
            {loading && (
              <>
                {[...Array(4)].map((_, i) => (
                  <div
                    key={`loading-${i}`}
                    className='bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100'
                  >
                    <div className='w-full h-48 bg-gray-200 animate-pulse' />
                    <div className='p-4'>
                      <div className='h-4 bg-gray-200 rounded animate-pulse mb-3' />
                      <div className='flex items-center justify-between'>
                        <div className='flex items-center space-x-2'>
                          <div className='w-6 h-6 bg-gray-200 rounded-full animate-pulse' />
                          <div className='space-y-1'>
                            <div className='h-3 w-16 bg-gray-200 rounded animate-pulse' />
                            <div className='h-2 w-12 bg-gray-200 rounded animate-pulse' />
                          </div>
                        </div>
                        <div className='flex space-x-3'>
                          <div className='h-3 w-8 bg-gray-200 rounded animate-pulse' />
                          <div className='h-3 w-8 bg-gray-200 rounded animate-pulse' />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {/* Modal */}
        {isModalOpen &&
          selectedMemory &&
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
                  className='absolute top-0 right-0 z-10 m-4 p-3 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70 transition-opacity'
                  onClick={closeModal}
                >
                  <svg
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
                  className='absolute left-0 top-1/2 transform -translate-y-1/2 p-3 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70 m-4 transition-opacity'
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateMemory('prev');
                  }}
                >
                  <svg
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
                  className='absolute right-0 top-1/2 transform -translate-y-1/2 p-3 text-white bg-black bg-opacity-50 rounded-full hover:bg-opacity-70 m-4 transition-opacity'
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateMemory('next');
                  }}
                >
                  <svg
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
                  {selectedMemory.type === 'image' ? (
                    <div className='relative w-full max-h-[80vh]'>
                      <Image
                        src={getMediaSource(selectedMemory, true)}
                        alt={
                          selectedMemory.caption ||
                          selectedMemory.originalFileName ||
                          'Memory image'
                        }
                        width={800}
                        height={600}
                        className='mx-auto max-h-[80vh] object-contain rounded-lg shadow-2xl'
                        onError={(e) => {
                          const img = e.target as HTMLImageElement;
                          const currentSrc = img.src;
                          
                          // Enhanced error handling for modal image loading with proper cascade
                          // If this was a server image that failed, try client thumbnail as fallback
                          if ((currentSrc.includes('cloudfront') || currentSrc.includes('s3')) && 
                              !currentSrc.startsWith('data:')) {
                            if (selectedMemory.clientThumbnail) {
                              console.log(`Server image failed for ${selectedMemory.id}, falling back to client thumbnail`);
                              img.src = selectedMemory.clientThumbnail.dataUrl;
                              return;
                            }
                          }
                          
                          // If client thumbnail failed or no client thumbnail available, use placeholder
                          console.log(`Using placeholder for ${selectedMemory.id}`);
                          img.src = selectedMemory.type === 'video' ? getVideoPlaceholderDataUrl() : getPlaceholderDataUrl();
                          img.onerror = null; // Prevent infinite loop
                        }}
                      />
                    </div>
                  ) : selectedMemory.type === 'video' ? (
                    <div className='relative w-full max-h-[80vh]'>
                      <video
                        controls
                        autoPlay
                        className='mx-auto max-h-[80vh] max-w-full rounded-lg shadow-2xl'
                        src={getMediaSource(selectedMemory, true)}
                        poster={
                          selectedMemory.thumbnailKey
                            ? getCloudFrontUrl(selectedMemory.thumbnailKey)
                            : selectedMemory.clientThumbnail
                            ? selectedMemory.clientThumbnail.dataUrl
                            : getVideoPlaceholderDataUrl()
                        }
                        onError={() => {
                          console.warn(
                            `Video not found: ${selectedMemory.s3Key}`
                          );
                          // Could potentially show a fallback video or message here
                        }}
                      >
                        Your browser does not support the video tag.
                      </video>
                    </div>
                  ) : selectedMemory.type === 'audio' ? (
                    <div className='bg-gradient-to-br from-orange-500 to-amber-500 rounded-2xl p-12 text-center text-white max-w-md mx-auto shadow-2xl'>
                      <div className='bg-white bg-opacity-20 rounded-full p-8 mx-auto mb-6 w-24 h-24 flex items-center justify-center'>
                        <svg
                          className='h-12 w-12'
                          fill='none'
                          viewBox='0 0 24 24'
                          stroke='currentColor'
                        >
                          <path
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            strokeWidth={2}
                            d='M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z'
                          />
                        </svg>
                      </div>
                      <h3 className='text-2xl font-bold mb-2'>Audio Memory</h3>
                      {selectedMemory.duration && (
                        <p className='text-white text-opacity-90 mb-6'>
                          Duration: {formatDuration(selectedMemory.duration)}
                        </p>
                      )}
                      <audio
                        controls
                        className='w-full'
                        src={getMediaSource(selectedMemory, true)}
                      >
                        Your browser does not support the audio element.
                      </audio>
                    </div>
                  ) : selectedMemory.type === 'text' ? (
                    <TextMemoryModal memory={selectedMemory} />
                  ) : null}
                </div>

                {/* Social Actions and Details */}
                {selectedMemory && (
                  <div className='bg-black bg-opacity-70 text-white p-6 mt-2 rounded-lg backdrop-blur-sm'>
                    {/* Social Actions Bar */}
                    <div className='flex items-center justify-between mb-4'>
                      <div className='flex items-center gap-4'>
                        <LikeButton
                          memorialId={memorialId}
                          mediaId={selectedMemory.id}
                          initialLiked={selectedMemory.userHasLiked || false}
                          initialCount={selectedMemory.likes}
                          onCountChange={(newCount) =>
                            handleLikeCountChange(selectedMemory.id, newCount)
                          }
                          className='text-white hover:text-red-400'
                        />
                        <SocialStats
                          likesCount={selectedMemory.likes}
                          commentsCount={selectedMemory.comments}
                          className='text-white'
                        />
                      </div>
                    </div>

                    {/* Caption */}
                    {selectedMemory.caption ? (
                      <p className='text-lg mb-4 leading-relaxed'>
                        {selectedMemory.caption}
                      </p>
                    ) : (
                      <p className='text-gray-300 mb-4'>
                        {selectedMemory.originalFileName || 'No caption'}
                      </p>
                    )}

                    {/* Author and date */}
                    <div className='flex items-center space-x-3 text-sm border-t border-white border-opacity-20 pt-3 mb-4'>
                      <span className='font-medium'>
                        By {selectedMemory.author.name}
                      </span>
                      <span>•</span>
                      <span>{selectedMemory.date}</span>
                    </div>

                    {/* Comments Section */}
                    <div className='border-t border-white border-opacity-20 pt-4'>
                      <CommentsSection
                        memorialId={memorialId}
                        mediaId={selectedMemory.id}
                        initialComments={selectedMemory.recentComments || []}
                        currentUserId={currentUserId}
                        currentUserName='Current User'
                        className='text-white'
                        onCommentsChange={(newCount, newComments) => {
                          handleCommentsCountChange(
                            selectedMemory.id,
                            newCount
                          );
                          // Update recentComments for this memory in local state
                          if (newComments) {
                            setOriginalRecords((prev) =>
                              prev.map((record) =>
                                record.uuid === selectedMemory.id
                                  ? {
                                      ...record,
                                      recentComments: newComments.slice(0, 3),
                                      commentsCount: newCount,
                                    }
                                  : record
                              )
                            );
                          }
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>,
            document.body
          )}

        {/* Comments Modal */}
        {commentsModalOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className={`
                fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black bg-opacity-50
                comments-modal-backdrop
                ${commentsModalClosing ? 'closing' : ''}
              `}
              onClick={handleCommentsModalClose}
            >
              <div
                className={`
                  relative w-full bg-white shadow-xl overflow-hidden
                  comments-modal-content
                  ${commentsModalClosing ? 'closing' : ''}
                  
                  // Mobile styles
                  rounded-t-2xl h-[85vh] flex flex-col
                  
                  // Desktop styles
                  md:rounded-lg md:h-[80vh] md:max-w-4xl md:w-full
                `}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Fixed Header */}
                <div className='flex items-center justify-between p-4 border-b border-gray-200 bg-white flex-shrink-0'>
                  <h3 className='text-lg font-semibold text-gray-900'>
                    Comments
                  </h3>
                  <button
                    onClick={handleCommentsModalClose}
                    className='p-2 hover:bg-gray-100 rounded-full transition-colors'
                  >
                    <svg
                      className='h-5 w-5 text-gray-500'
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
                </div>

                {/* Scrollable Comments Content */}
                <div className='flex-1 min-h-0 overflow-y-auto p-4 pb-0 comments-scroll-area'>
                  {commentsModalOpen && (
                    <CommentsSection
                      memorialId={memorialId}
                      mediaId={commentsModalOpen}
                      initialComments={modalComments}
                      currentUserId={currentUserId}
                      currentUserName='Current User'
                      onCommentsChange={handleCommentsModalCountChange}
                      isModal={true}
                      showForm={false}
                    />
                  )}
                </div>

                {/* Fixed Footer with Comment Form */}
                <div className='border-t border-gray-200 p-4 bg-white flex-shrink-0'>
                  {currentUserId && commentsModalOpen && (
                    <CommentsSection
                      memorialId={memorialId}
                      mediaId={commentsModalOpen}
                      initialComments={modalComments}
                      currentUserId={currentUserId}
                      currentUserName='Current User'
                      onCommentsChange={handleCommentsModalCountChange}
                      isModal={true}
                      showForm={true}
                      showCommentsList={false}
                    />
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* Edit Modal */}
        {editingMemory &&
          (() => {
            const mediaRecord = originalRecords.find(
              (r) => r.uuid === editingMemory.id
            );
            return mediaRecord ? (
              <MediaEditModal
                media={mediaRecord}
                memorialId={memorialId}
                isOpen={isEditModalOpen}
                onClose={handleCloseEditModal}
                onSave={handleSaveMemory}
              />
            ) : null;
          })()}

        {/* Delete Confirmation Dialog */}
        <DeleteConfirmationDialog
          isOpen={deleteDialogOpen}
          onClose={closeDeleteDialog}
          onConfirm={confirmDelete}
          itemName={memoryToDelete?.caption || memoryToDelete?.originalFileName}
          itemType='memory'
          isLoading={
            memoryToDelete ? deletingMemories.has(memoryToDelete.id) : false
          }
        />
      </div>
    </div>
  );
}
