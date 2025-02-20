export interface UserRecord {
  // Primary Key
  userId: string;

  // Attributes
  name: string;
  email: string;
  createdAt: string;
  profilePhoto?: string;
  role: 'admin' | 'user';
}
