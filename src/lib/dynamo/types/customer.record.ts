/* 
Partition Key: slug
Sort Key: createdAt ?
*/

export interface CustomerRecord {
  /** A unique slug used as the primary key (e.g., "john", "jane") */
  slug: string;
  
  /** The customer’s display name */
  customerName: string;
  
  /** Primary background color or image URL for the customer's branded page */
  themeBackground: string;
  
  /** Primary text or accent color for the customer's branded page */
  themeColor: string;
  
  /** Optional custom content or additional branding settings */
  customContent?: string;
  
  /** Timestamps for record creation and (optionally) updates */
  createdAt: string; // ISO date string, e.g., new Date().toISOString()
  updatedAt?: string;
}