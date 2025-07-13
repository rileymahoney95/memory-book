import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { EmailOptions, EmailResult, EmailConfig } from './types';
import logger from '../logger';

class EmailService {
  private sesClient: SESClient;
  private config: EmailConfig;

  constructor() {
    this.config = {
      region: process.env.AWS_SES_REGION || 'us-east-1',
      fromEmail: process.env.AWS_SES_FROM_EMAIL || 'help@my-memory-book.com',
      fromName: process.env.AWS_SES_FROM_NAME || 'My Memory Book Support',
      supportEmail: process.env.SUPPORT_EMAIL || 'help@my-memory-book.com',
    };

    // Validate required AWS credentials
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

    if (!accessKeyId || !secretAccessKey) {
      const missingVars = [];
      if (!accessKeyId) missingVars.push('AWS_ACCESS_KEY_ID');
      if (!secretAccessKey) missingVars.push('AWS_SECRET_ACCESS_KEY');
      
      throw new Error(
        `Missing required AWS credentials: ${missingVars.join(', ')}. ` +
        'These environment variables are required for SES email service.'
      );
    }

    this.sesClient = new SESClient({
      region: this.config.region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    try {
      const command = new SendEmailCommand({
        Source: `${this.config.fromName} <${this.config.fromEmail}>`,
        Destination: {
          ToAddresses: Array.isArray(options.to) ? options.to : [options.to],
        },
        Message: {
          Subject: {
            Data: options.subject,
            Charset: 'UTF-8',
          },
          Body: {
            Html: options.html
              ? {
                  Data: options.html,
                  Charset: 'UTF-8',
                }
              : undefined,
            Text: options.text
              ? {
                  Data: options.text,
                  Charset: 'UTF-8',
                }
              : undefined,
          },
        },
        ReplyToAddresses: options.replyTo ? [options.replyTo] : undefined,
      });

      const result = await this.sesClient.send(command);

      logger.info('Email sent successfully', {
        messageId: result.MessageId,
        to: options.to,
        subject: options.subject,
      });

      return {
        success: true,
        messageId: result.MessageId,
      };
    } catch (error) {
      logger.error('Failed to send email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        to: options.to,
        subject: options.subject,
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send email',
      };
    }
  }

  async sendSupportEmail(
    to: string,
    subject: string,
    html: string
  ): Promise<EmailResult> {
    logger.info('Sending support confirmation email', {
      to,
      from: this.config.fromEmail,
      subject,
    });

    return this.sendEmail({
      to,
      subject,
      html,
      replyTo: this.config.supportEmail,
    });
  }

  async sendSupportForward(supportData: any): Promise<EmailResult> {
    logger.info('Sending support forward email', {
      to: this.config.supportEmail,
      from: this.config.fromEmail,
      replyTo: supportData.email,
      subject: supportData.subject,
    });

    return this.sendEmail({
      to: this.config.supportEmail,
      subject: `Support Request: ${supportData.subject}`,
      html: supportData.html,
      replyTo: supportData.email,
      // Note: Attachments are not supported with simple SES SendEmailCommand
      // For production, would need to use SendRawEmailCommand with multipart/mixed
    });
  }

  getConfig(): EmailConfig {
    return this.config;
  }
}

export const emailService = new EmailService();
export default emailService;
