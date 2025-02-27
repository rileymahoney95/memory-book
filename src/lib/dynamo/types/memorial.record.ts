interface PaymentInfo {
  paymentId: string;
  paymentAmount: number | null;
  paymentDate: string;
  paymentStatus: string;
  planId: string;
}

export interface MemorialRecord {
  /** Primary key for the memorial */
  memorialId: string;

  /** Memorial details */
  name: string;
  memorialType: string;
  memorialUrl?: string;
  memorialPhoto?: string;

  /** Dates */
  dateOfBirth: string;
  dateOfDeath: string;

  /** Content */
  shortBio?: string;

  /** Ownership and access */
  ownerUserId: string;
  slug: string;

  /** Status and visibility */
  status: 'active' | 'archived';
  visibility: 'public' | 'private' | 'deleted';

  /** Service information */
  serviceDate?: string;
  location?: string;
  serviceUrl?: string;

  /** Record metadata */
  createdAt: string;

  paymentInfo?: PaymentInfo;
}
