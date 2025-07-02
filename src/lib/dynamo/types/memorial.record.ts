import {
  MemorialStatus,
  MemorialVisibility,
} from '@/app/constants/memorial.constants';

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
  firstName: string;
  middleName?: string;
  lastName: string;
  nickname?: string;
  memorialType: string;
  memorialUrl?: string;
  memorialPhoto?: string;
  memorialPhotoKey?: string; // S3 key for main photo
  coverPhotos?: string[]; // Array of signed URLs for cover photos
  coverPhotoKeys?: string[]; // Array of S3 keys for cover photos

  /** Dates */
  dateOfBirth: string;
  dateOfDeath: string;

  /** Content */
  shortBio?: string;
  obituary?: string; // New field for obituary

  /** Ownership and access */
  ownerUserId: string;
  slug: string;

  /** Status and visibility */
  status: MemorialStatus;
  visibility: MemorialVisibility;

  /** Service information */
  serviceDate?: string;
  location?: string;
  address?: string; // Optional address for location that can link to Google Maps
  serviceUrl?: string;
  serviceCaption?: string; // New field for service caption

  /** Record metadata */
  createdAt: string;

  paymentInfo?: PaymentInfo;
}
