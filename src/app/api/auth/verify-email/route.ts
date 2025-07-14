import { NextRequest, NextResponse } from 'next/server';
import { DynamoUsersClient } from '@/lib/dynamo/users-client';
import { emailService } from '@/lib/email/email-service';
import { withRateLimit } from '@/lib/security/rate-limiter';
import {
  isTokenExpired,
  getErrorMessage,
} from '@/lib/auth/password-utils';
import { validateUrlParams } from '@/lib/validation/auth-schemas';
import { logSecurityEvent, logError } from '@/lib/logger';

async function verifyEmailHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');
    const email = searchParams.get('email');

    // Validate token parameter using Zod
    const tokenValidation = validateUrlParams.token(token);
    if (!tokenValidation.isValid) {
      logSecurityEvent('email_verification_invalid_token', {
        error: tokenValidation.error,
        tokenLength: token?.length || 0,
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      const errorUrl = `/auth/verification-error?error=invalid_token&message=${encodeURIComponent('Invalid verification link format.')}`;
      return NextResponse.redirect(new URL(errorUrl, request.url));
    }

    // Validate email parameter using Zod
    const emailValidation = validateUrlParams.email(email);
    if (!emailValidation.isValid) {
      logSecurityEvent('email_verification_invalid_email', {
        error: emailValidation.error,
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      const errorUrl = `/auth/verification-error?error=invalid_email&message=${encodeURIComponent('Invalid verification link. Please check your email and try again.')}`;
      return NextResponse.redirect(new URL(errorUrl, request.url));
    }

    // At this point, token and email are validated and sanitized by Zod
    const validatedToken = token!;
    const validatedEmail = email!;

    const dynamoClient = new DynamoUsersClient();

    // Find user by verification token
    const user = await dynamoClient.getUserByVerificationToken(validatedToken);
    
    if (!user) {
      logSecurityEvent('email_verification_token_not_found', {
        email: '[REDACTED]',
        tokenLength: validatedToken.length,
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      const errorUrl = `/auth/verification-error?error=token_not_found&message=${encodeURIComponent(getErrorMessage('verificationExpired'))}`;
      return NextResponse.redirect(new URL(errorUrl, request.url));
    }

    // Verify email matches the token user
    if (user.email !== validatedEmail) {
      logSecurityEvent('email_verification_email_mismatch', {
        userId: user.userId,
        tokenEmail: '[REDACTED]',
        providedEmail: '[REDACTED]',
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      const errorUrl = `/auth/verification-error?error=email_mismatch&message=${encodeURIComponent('Invalid verification link. Please check your email and try again.')}`;
      return NextResponse.redirect(new URL(errorUrl, request.url));
    }

    // Check if user is already verified
    if (user.emailVerified) {
      logSecurityEvent('email_verification_already_verified', {
        userId: user.userId,
        email: '[REDACTED]',
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      const successUrl = `/auth/verification-success?message=${encodeURIComponent('Your email is already verified. You can sign in now.')}`;
      return NextResponse.redirect(new URL(successUrl, request.url));
    }

    // Check token expiration
    if (!user.emailVerificationExpires || isTokenExpired(user.emailVerificationExpires)) {
      logSecurityEvent('email_verification_token_expired', {
        userId: user.userId,
        email: '[REDACTED]',
        expiresAt: user.emailVerificationExpires,
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      const errorUrl = `/auth/verification-error?error=token_expired&message=${encodeURIComponent(getErrorMessage('verificationExpired'))}&email=${encodeURIComponent(validatedEmail)}`;
      return NextResponse.redirect(new URL(errorUrl, request.url));
    }

    // Update user verification status
    await dynamoClient.updateUserVerification(user.userId, true);

    // Send welcome email
    const loginUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/auth/login`;
    const welcomeEmailResult = await emailService.sendWelcomeEmail({
      name: user.name,
      email: user.email,
      loginUrl,
    });

    if (!welcomeEmailResult.success) {
      // Log welcome email failure but don't fail the verification
      logError(new Error('Failed to send welcome email'), {
        action: 'welcome_email_failed',
        userId: user.userId,
        email: '[REDACTED]',
        error: welcomeEmailResult.error,
      });
    }

    // Log successful verification
    logSecurityEvent('email_verified_successfully', {
      userId: user.userId,
      email: '[REDACTED]',
      provider: user.provider || 'credentials',
      welcomeEmailSent: welcomeEmailResult.success,
      ip: request.headers.get('x-forwarded-for') || 'unknown',
    });

    // Redirect to success page
    const successUrl = `/auth/verification-success?message=${encodeURIComponent('Email verified successfully! You can now sign in to your account.')}`;
    return NextResponse.redirect(new URL(successUrl, request.url));

  } catch (error) {
    logError(error as Error, {
      action: 'email_verification_failed',
      ip: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });

    const errorUrl = `/auth/verification-error?error=internal_error&message=${encodeURIComponent(getErrorMessage('unknownError'))}`;
    return NextResponse.redirect(new URL(errorUrl, request.url));
  }
}

// Apply rate limiting to verification endpoint
const rateLimitedHandler = withRateLimit('auth', {
  skipCondition: (request) => {
    // Skip rate limiting for health checks
    return request.url.includes('/health');
  },
});

export async function GET(request: NextRequest) {
  return rateLimitedHandler(request, () => verifyEmailHandler(request));
}

// Also handle POST for form submissions (some email clients may POST)
export async function POST(request: NextRequest) {
  return rateLimitedHandler(request, () => verifyEmailHandler(request));
}