import { useState, useEffect } from 'react';

interface TextContentState {
  content: string | null;
  loading: boolean;
  error: string | null;
}

const textContentCache = new Map<string, string>();

export function useTextContent(s3Key: string | null, enabled: boolean = true) {
  const [state, setState] = useState<TextContentState>({
    content: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!s3Key || !enabled) {
      setState({ content: null, loading: false, error: null });
      return;
    }

    // Check cache first
    if (textContentCache.has(s3Key)) {
      setState({
        content: textContentCache.get(s3Key)!,
        loading: false,
        error: null,
      });
      return;
    }

    let isMounted = true;

    const fetchTextContent = async () => {
      setState(prev => ({ ...prev, loading: true, error: null }));

      try {
        const response = await fetch(`/api/media/${s3Key}`);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch text content: ${response.status}`);
        }

        const content = await response.text();
        
        if (isMounted) {
          // Cache the content
          textContentCache.set(s3Key, content);
          
          setState({
            content,
            loading: false,
            error: null,
          });
        }
      } catch (error) {
        if (isMounted) {
          setState({
            content: null,
            loading: false,
            error: error instanceof Error ? error.message : 'Failed to load text content',
          });
        }
      }
    };

    fetchTextContent();

    return () => {
      isMounted = false;
    };
  }, [s3Key, enabled]);

  return state;
}

export function getTextPreview(content: string | null, maxLength: number = 150): string {
  if (!content) return '';
  
  if (content.length <= maxLength) {
    return content;
  }
  
  return content.substring(0, maxLength).trim() + '...';
}