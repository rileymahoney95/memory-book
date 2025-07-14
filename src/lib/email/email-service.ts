import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import {
  EmailOptions,
  EmailResult,
  EmailConfig,
  EmailVerificationData,
  WelcomeEmailData,
  EmailTemplateType,
} from './types';
import { renderEmailToHtml } from './templates/template-renderer';
import { EmailVerificationTemplate } from './templates/email-verification';
import { WelcomeTemplate } from './templates/welcome';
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
        name: (error as { name?: string })?.name,
        code: (error as { Code?: string; code?: string })?.Code || (error as { Code?: string; code?: string })?.code,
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

  async sendSupportForward(supportData: Record<string, unknown>): Promise<EmailResult> {
    logger.info('Sending support forward email', {
      to: this.config.supportEmail,
      from: this.config.fromEmail,
      replyTo: supportData.email,
      subject: supportData.subject,
    });

    return this.sendEmail({
      to: this.config.supportEmail,
      subject: `Support Request: ${supportData.subject}`,
      html: supportData.html as string,
      replyTo: supportData.email as string,
      // Note: Attachments are not supported with simple SES SendEmailCommand
      // For production, would need to use SendRawEmailCommand with multipart/mixed
    });
  }

  getConfig(): EmailConfig {
    return this.config;
  }

  // Email verification methods
  async sendEmailVerification(
    data: EmailVerificationData
  ): Promise<EmailResult> {
    try {
      logger.info('Sending email verification', {
        to: data.email,
        name: data.name,
      });

      const html = await renderEmailToHtml(
        EmailVerificationTemplate({
          name: data.name,
          verificationUrl: data.verificationUrl,
          expiresIn: data.expiresIn,
        })
      );

      return this.sendEmail({
        to: data.email,
        subject: 'Verify Your Email - MemoryBook',
        html,
      });
    } catch (error) {
      logger.error('Failed to send email verification', {
        error: error instanceof Error ? error.message : 'Unknown error',
        to: data.email,
      });

      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Failed to send verification email',
      };
    }
  }

  async sendWelcomeEmail(data: WelcomeEmailData): Promise<EmailResult> {
    try {
      logger.info('Sending welcome email', {
        to: data.email,
        name: data.name,
      });

      const html = await renderEmailToHtml(
        WelcomeTemplate({
          name: data.name,
          loginUrl: data.loginUrl,
        })
      );

      return this.sendEmail({
        to: data.email,
        subject: 'Welcome to MemoryBook - Your Account is Ready!',
        html,
      });
    } catch (error) {
      logger.error('Failed to send welcome email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        to: data.email,
      });

      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Failed to send welcome email',
      };
    }
  }

  // Generic template renderer method for future extensibility
  async sendTemplateEmail(
    templateType: EmailTemplateType,
    templateData: Record<string, unknown>,
    to: string,
    subject: string
  ): Promise<EmailResult> {
    try {
      let html: string;

      switch (templateType) {
        case 'email-verification':
          html = await renderEmailToHtml(
            EmailVerificationTemplate(templateData as unknown as EmailVerificationData)
          );
          break;

        case 'welcome':
          html = await renderEmailToHtml(
            WelcomeTemplate(templateData as unknown as WelcomeEmailData)
          );
          break;

        default:
          throw new Error(`Unsupported template type: ${templateType}`);
      }

      return this.sendEmail({
        to,
        subject,
        html,
      });
    } catch (error) {
      logger.error('Failed to send template email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        templateType,
        to,
      });

      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Failed to send template email',
      };
    }
  }
}

export const emailService = new EmailService();
export default emailService;
