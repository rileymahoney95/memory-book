export interface EmailConfig {
  region: string;
  fromEmail: string;
  fromName: string;
  supportEmail: string;
}

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface EmailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  attachments?: EmailAttachment[];
  replyTo?: string;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface SupportEmailData {
  name: string;
  email: string;
  category: string;
  priority: string;
  subject: string;
  description: string;
  attachments?: EmailAttachment[];
}

// Email verification template data
export interface EmailVerificationData {
  name: string;
  email: string;
  verificationUrl: string;
  expiresIn: string;
}

// Welcome email template data
export interface WelcomeEmailData {
  name: string;
  email: string;
  loginUrl: string;
}

// Password reset template data (for future use)
export interface PasswordResetData {
  name: string;
  email: string;
  resetUrl: string;
  expiresIn: string;
}

// Email template types
export type EmailTemplateType = 
  | 'email-verification'
  | 'welcome'
  | 'password-reset'
  | 'support-confirmation'
  | 'support-forward';

// Template data union type
export type EmailTemplateData = 
  | EmailVerificationData
  | WelcomeEmailData
  | PasswordResetData
  | SupportEmailData;