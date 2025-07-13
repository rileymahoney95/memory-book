export interface UserRecord {
  // Primary Key
  userId: string;

  // Attributes
  name: string;
  email: string;
  createdAt: string;
  profilePhoto?: string;
  role: 'admin' | 'user';
  provider?: string;
  providerId?: string;
  
  // Email verification fields
  emailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: string;
  emailVerificationSentAt?: string;
  passwordHash?: string; // For email/password users
  lastPasswordChange?: string;
  loginAttempts?: number;
  lockoutUntil?: string;
}
