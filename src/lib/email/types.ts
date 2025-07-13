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