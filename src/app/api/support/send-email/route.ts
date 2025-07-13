import { NextRequest, NextResponse } from 'next/server';
import { emailService } from '@/lib/email/email-service';
import { SupportConfirmationTemplate } from '@/lib/email/templates/support-confirmation';
import { SupportForwardTemplate } from '@/lib/email/templates/support-forward';
import { renderEmailToHtml } from '@/lib/email/templates/template-renderer';
import logger from '@/lib/logger';
import { v4 as uuidv4 } from 'uuid';

interface SupportRequestBody {
  name: string;
  email: string;
  category: string;
  priority: string;
  subject: string;
  description: string;
  attachments?: Array<{
    filename: string;
    content: string; // base64 encoded
    contentType: string;
  }>;
}

export async function POST(request: NextRequest) {
  try {
    const body: SupportRequestBody = await request.json();

    // Validate required fields
    if (!body.name || !body.email || !body.subject || !body.description) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Generate unique ticket ID
    const ticketId = `MB-${Date.now()}-${uuidv4()
      .substring(0, 8)
      .toUpperCase()}`;

    // Note: Attachments are mentioned in the email but not actually attached
    // due to SES SendEmailCommand limitations. For full attachment support,
    // would need to implement SendRawEmailCommand with multipart/mixed format.

    // Render confirmation email for user
    const confirmationHtml = await renderEmailToHtml(
      SupportConfirmationTemplate({
        name: body.name,
        subject: body.subject,
        category: body.category,
        priority: body.priority,
        ticketId,
      })
    );

    // Render forward email for support team
    const forwardHtml = await renderEmailToHtml(
      SupportForwardTemplate({
        name: body.name,
        email: body.email,
        subject: body.subject,
        category: body.category,
        priority: body.priority,
        description: body.description,
        ticketId,
        attachments: body.attachments?.map((att) => ({
          filename: att.filename,
          contentType: att.contentType,
        })),
      })
    );

    // Send confirmation email to user
    const confirmationResult = await emailService.sendSupportEmail(
      body.email,
      `Support Request Received - ${ticketId}`,
      confirmationHtml
    );

    // Send forward email to support team
    const forwardResult = await emailService.sendSupportForward({
      email: body.email,
      subject: `[${body.category}] [${body.priority}] ${body.subject}`,
      html: forwardHtml,
    });

    // Log results with specific details
    logger.info('Support request processed', {
      ticketId,
      userEmail: body.email,
      category: body.category,
      priority: body.priority,
      confirmationSent: confirmationResult.success,
      forwardSent: forwardResult.success,
      confirmationError: confirmationResult.success
        ? null
        : confirmationResult.error,
      forwardError: forwardResult.success ? null : forwardResult.error,
    });

    // Check if both emails were sent successfully
    if (!confirmationResult.success || !forwardResult.success) {
      logger.error('Failed to send support emails', {
        ticketId,
        userEmail: body.email,
        confirmationResult: {
          success: confirmationResult.success,
          error: confirmationResult.error,
        },
        forwardResult: {
          success: forwardResult.success,
          error: forwardResult.error,
        },
      });

      return NextResponse.json(
        {
          error:
            'Failed to send support request. Please try again or contact us directly at help@my-memory-book.com.',
          ticketId,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      ticketId,
      message:
        'Support request sent successfully. You will receive a confirmation email shortly.',
    });
  } catch (error) {
    logger.error('Error processing support request', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
