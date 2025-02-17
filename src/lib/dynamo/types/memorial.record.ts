import { MediaMetadataRecord } from './media-metadata.record';

/* 
Partition Key: id
Sort Key: customerSlug
*/

export interface MemorialRecord {
  /** A unique identifier for the memorial page (could be a UUID) */
  id: string;
  
  /** Reference to the customer’s slug to associate the memorial with a customer */
  customerSlug: string;
  
  /** Title of the memorial (e.g., "In Loving Memory of John Doe") */
  title: string;
  
  /** The obituary text or main description of the memorial */
  obituary: string;
  
  /** Service information, such as dates, times, and locations */
  serviceInfo?: string;
  
  /** Flag to indicate whether the memorial page is public or private */
  isPublic: boolean;
  
  /** Optionally, you can store a list of media items (or manage media in a separate table) */
  media?: MediaMetadataRecord[];
  
  /** Timestamps for record creation and (optionally) updates */
  createdAt: string;
  updatedAt?: string;
}