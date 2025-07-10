import { useState, useEffect, useCallback } from 'react';

interface TextContentState {
  content: string | null;
  loading: boolean;
  error: string | null;
  lastEditedAt?: string;
  lastEditedBy?: string;
  wordCount: number;
  characterCount: number;
  editCount?: number;
}

interface TextContentPermissions {
  canEdit: boolean;
  canDelete: boolean;
  canView: boolean;
}

interface UseTextContentFromDBOptions {
  enabled?: boolean;
  refreshInterval?: number;
  onError?: (error: string) => void;
}

interface UseTextContentFromDBResult extends TextContentState {
  permissions: TextContentPermissions | null;
  refresh: () => Promise<void>;
  updateContent: (newContent: string) => Promise<void>;
}

// Simple in-memory cache for text content
const textContentCache = new Map<string, {
  data: TextContentState & { permissions: TextContentPermissions };
  timestamp: number;
}>();

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export function useTextContentFromDB(
  memorialId: string,
  uuid: string,
  options: UseTextContentFromDBOptions = {}
): UseTextContentFromDBResult {
  const { enabled = true, refreshInterval, onError } = options;
  
  const [state, setState] = useState<TextContentState>({
    content: null,
    loading: false,
    error: null,
    wordCount: 0,
    characterCount: 0,
  });

  const [permissions, setPermissions] = useState<TextContentPermissions | null>(null);

  const cacheKey = `${memorialId}-${uuid}`;

  const fetchTextContent = useCallback(async (skipCache = false) => {
    console.log('🔄 fetchTextContent called', { 
      memorialId, 
      uuid, 
      enabled, 
      skipCache,
      cacheKey,
      hasCachedData: textContentCache.has(cacheKey)
    });
    
    if (!memorialId || !uuid || !enabled) {
      setState(prev => ({ ...prev, content: null, loading: false, error: null }));
      setPermissions(null);
      return;
    }

    // Check cache first (unless skipCache is true)
    if (!skipCache && textContentCache.has(cacheKey)) {
      const cached = textContentCache.get(cacheKey)!;
      const isExpired = Date.now() - cached.timestamp > CACHE_DURATION;
      
      console.log('🔄 Found cached data', { 
        cacheKey, 
        isExpired, 
        cacheAge: Date.now() - cached.timestamp,
        contentLength: cached.data.content?.length || 0
      });
      
      if (!isExpired) {
        setState({
          content: cached.data.content,
          loading: false,
          error: cached.data.error,
          lastEditedAt: cached.data.lastEditedAt,
          lastEditedBy: cached.data.lastEditedBy,
          wordCount: cached.data.wordCount,
          characterCount: cached.data.characterCount,
          editCount: cached.data.editCount,
        });
        setPermissions(cached.data.permissions);
        return;
      }
    }

    console.log('🔄 Fetching fresh content from API', { memorialId, uuid, skipCache });
    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(`/api/media/${memorialId}/${uuid}/content`);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Failed to fetch text content: ${response.status}`);
      }

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.message || 'Failed to retrieve text content');
      }

      const newState: TextContentState = {
        content: result.data.textContent,
        loading: false,
        error: null,
        lastEditedAt: result.data.lastEditedAt,
        lastEditedBy: result.data.lastEditedBy,
        wordCount: result.data.wordCount,
        characterCount: result.data.characterCount,
        editCount: result.data.editCount,
      };

      const newPermissions: TextContentPermissions = result.permissions;

      console.log('🔄 Fresh content fetched from API', {
        memorialId,
        uuid,
        contentLength: newState.content?.length || 0,
        wordCount: newState.wordCount,
        characterCount: newState.characterCount
      });

      // Update cache
      textContentCache.set(cacheKey, {
        data: { ...newState, permissions: newPermissions },
        timestamp: Date.now(),
      });

      setState(newState);
      setPermissions(newPermissions);
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load text content';
      
      setState(prev => ({
        ...prev,
        content: null,
        loading: false,
        error: errorMessage,
      }));
      
      setPermissions(null);
      
      if (onError) {
        onError(errorMessage);
      }
    }
  }, [memorialId, uuid, enabled, cacheKey, onError]);

  const updateContent = useCallback(async (newContent: string) => {
    if (!memorialId || !uuid) {
      throw new Error('Memorial ID and UUID are required');
    }

    // Validate content length
    if (newContent.length > 50000) {
      throw new Error('Text content must be 50,000 characters or less');
    }

    try {
      const response = await fetch(`/api/media/${memorialId}/${uuid}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          textContent: newContent,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Failed to update text content: ${response.status}`);
      }

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.message || 'Failed to update text content');
      }

      // Invalidate cache and refresh content
      textContentCache.delete(cacheKey);
      await fetchTextContent(true);

    } catch (error) {
      console.error('Error updating text content:', error);
      throw error;
    }
  }, [memorialId, uuid, cacheKey, fetchTextContent]);

  const refresh = useCallback(async () => {
    textContentCache.delete(cacheKey);
    await fetchTextContent(true);
  }, [cacheKey, fetchTextContent]);

  useEffect(() => {
    fetchTextContent();
  }, [fetchTextContent]);

  // Set up refresh interval if specified
  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return;

    const interval = setInterval(() => {
      fetchTextContent(true);
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [refreshInterval, fetchTextContent]);

  // Listen for cache invalidation events (only in browser)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCacheInvalidation = (event: CustomEvent) => {
      const { memorialId: eventMemorialId, uuid: eventUuid } = event.detail;
      
      console.log('🔄 textContentCacheInvalidated event received', {
        hookMemorialId: memorialId,
        hookUuid: uuid,
        eventMemorialId,
        eventUuid,
        matches: eventMemorialId === memorialId && eventUuid === uuid
      });
      
      // If this hook is for the same memory that was invalidated, refresh
      if (eventMemorialId === memorialId && eventUuid === uuid) {
        console.log('🔄 TextContentFromDB: Cache invalidated, refreshing content', { memorialId, uuid });
        fetchTextContent(true);
      }
    };

    console.log('🔄 TextContentFromDB hook: Setting up cache invalidation listener', { memorialId, uuid });
    window.addEventListener('textContentCacheInvalidated', handleCacheInvalidation as EventListener);

    return () => {
      console.log('🔄 TextContentFromDB hook: Removing cache invalidation listener', { memorialId, uuid });
      window.removeEventListener('textContentCacheInvalidated', handleCacheInvalidation as EventListener);
    };
  }, [memorialId, uuid, fetchTextContent]);

  return {
    ...state,
    permissions,
    refresh,
    updateContent,
  };
}

// Utility function for text content validation (client-safe)
export function validateTextContentLength(content: string) {
  const characterCount = content.length;
  const wordCount = content.split(/\s+/).filter(word => word.length > 0).length;
  
  return {
    isValid: characterCount <= 50000,
    characterCount,
    wordCount,
    remainingCharacters: 50000 - characterCount,
    isNearLimit: characterCount > 45000, // Warn when approaching limit
    isEmpty: characterCount === 0,
  };
}

// Utility function for text preview (same as existing hook)
export function getTextPreview(content: string | null, maxLength: number = 150): string {
  if (!content) return '';
  
  if (content.length <= maxLength) {
    return content;
  }
  
  return content.substring(0, maxLength).trim() + '...';
}

// Helper to clear the cache for a specific memory (useful for testing)
export function clearTextContentCache(memorialId: string, uuid: string) {
  const cacheKey = `${memorialId}-${uuid}`;
  textContentCache.delete(cacheKey);
}

// Helper to clear all text content cache
export function clearAllTextContentCache() {
  textContentCache.clear();
}

// Helper to clear cache for a specific memory and trigger refresh for all active hooks
export function invalidateTextContentCache(memorialId: string, uuid: string) {
  const cacheKey = `${memorialId}-${uuid}`;
  const hadCachedData = textContentCache.has(cacheKey);
  textContentCache.delete(cacheKey);
  
  console.log('🔄 invalidateTextContentCache called', {
    memorialId,
    uuid,
    cacheKey,
    hadCachedData,
    isInBrowser: typeof window !== 'undefined',
    totalCacheSize: textContentCache.size
  });
  
  // Trigger a custom event that active hooks can listen to (only in browser)
  if (typeof window !== 'undefined') {
    const event = new CustomEvent('textContentCacheInvalidated', {
      detail: { memorialId, uuid, cacheKey }
    });
    window.dispatchEvent(event);
    console.log('🔄 textContentCacheInvalidated event dispatched', { memorialId, uuid });
  }
}