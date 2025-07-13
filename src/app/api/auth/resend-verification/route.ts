import { NextRequest, NextResponse } from 'next/server';
import { DynamoUsersClient } from '@/lib/dynamo/users-client';
import { emailService } from '@/lib/email/email-service';
import { withRateLimit } from '@/lib/security/rate-limiter';
import {
  generateEmailVerificationToken,
  checkAccountSecurity,
  getErrorMessage,
} from '@/lib/auth/password-utils';
import {
  resendVerificationSchema,
  parseAuthRequest,
} from '@/lib/validation/auth-schemas';
import { logSecurityEvent, logError } from '@/lib/logger';

async function resendVerificationHandler(request: NextRequest): Promise<NextResponse> {
  try {
    // Parse and validate request body using Zod
    const parseResult = await parseAuthRequest(request, resendVerificationSchema);
    
    if (!parseResult.success) {
      return NextResponse.json(parseResult.error, { status: 400 });
    }

    const { email } = parseResult.data;

    const dynamoClient = new DynamoUsersClient();

    // Check if user exists
    const user = await dynamoClient.getUserByEmail(email);
    if (!user) {
      // For security, don't reveal that the email doesn't exist
      // Return success to prevent email enumeration attacks
      logSecurityEvent('resend_verification_unknown_email', {
        email: '[REDACTED]',
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      return NextResponse.json(
        {
          success: true,
          message: 'If an account with this email exists and is not yet verified, a verification email has been sent.',
        },
        { status: 200 }
      );
    }

    // Check if user is already verified
    if (user.emailVerified) {
      return NextResponse.json(
        {
          success: false,
          message: 'This email address is already verified. You can sign in now.',
          error: 'already_verified',
        },
        { status: 400 }
      );
    }

    // Check account security (verification cooldown)
    const securityCheck = checkAccountSecurity({
      loginAttempts: user.loginAttempts,
      lockoutUntil: user.lockoutUntil,
      emailVerificationSentAt: user.emailVerificationSentAt,
    });

    if (!securityCheck.canResendVerification) {
      const cooldownRemaining = securityCheck.verificationCooldownExpiresAt 
        ? Math.ceil((securityCheck.verificationCooldownExpiresAt.getTime() - Date.now()) / 1000)
        : 600; // Default to 10 minutes

      logSecurityEvent('resend_verification_cooldown', {
        userId: user.userId,
        email: '[REDACTED]',
        cooldownRemaining,
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      return NextResponse.json(
        {
          success: false,
          message: `Please wait ${Math.ceil(cooldownRemaining / 60)} minutes before requesting another verification email.`,
          error: 'cooldown_active',
          cooldownRemaining,
        },
        { status: 429 }
      );
    }

    // Generate new verification token
    const { token, expiresAt } = generateEmailVerificationToken();

    // Update user with new verification token
    await dynamoClient.setEmailVerificationToken(user.userId, token, expiresAt);

    // Send verification email
    const verificationUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/auth/verify-email?token=${token}&email=${encodeURIComponent(email)}`;
    
    const emailResult = await emailService.sendEmailVerification({
      name: user.name,
      email,
      verificationUrl,
      expiresIn: '24 hours',
    });

    if (!emailResult.success) {
      logError(new Error('Failed to send verification email'), {
        action: 'resend_verification_email_failed',
        userId: user.userId,
        email: '[REDACTED]',
        error: emailResult.error,
      });

      return NextResponse.json(
        {
          success: false,
          message: 'Failed to send verification email. Please try again in a few minutes.',
          error: 'email_send_failed',
        },
        { status: 500 }
      );
    }

    // Log successful resend
    logSecurityEvent('verification_email_resent', {
      userId: user.userId,
      email: '[REDACTED]',
      ip: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      {
        success: true,
        message: 'A new verification email has been sent! Please check your inbox and spam folder.',
      },
      { status: 200 }
    );

  } catch (error) {
    logError(error as Error, {
      action: 'resend_verification_failed',
      ip: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage('unknownError'),
        error: 'internal_error',
      },
      { status: 500 }
    );
  }
}

// Apply stricter rate limiting to resend verification endpoint
// Using auth tier but with stricter IP-based limits
const rateLimitedHandler = withRateLimit('auth', {
  skipCondition: (request) => {
    // Skip rate limiting for health checks
    return request.url.includes('/health');
  },
});

export async function POST(request: NextRequest) {
  return rateLimitedHandler(request, () => resendVerificationHandler(request));
}