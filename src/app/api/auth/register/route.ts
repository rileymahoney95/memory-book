import { NextRequest, NextResponse } from 'next/server';
import { DynamoUsersClient } from '@/lib/dynamo/users-client';
import { emailService } from '@/lib/email/email-service';
import { withRateLimit } from '@/lib/security/rate-limiter';
import {
  hashPassword,
  generateEmailVerificationToken,
  getErrorMessage,
} from '@/lib/auth/password-utils';
import {
  registerRequestSchema,
  parseAuthRequest,
} from '@/lib/validation/auth-schemas';
import { logSecurityEvent, logError } from '@/lib/logger';
import { v4 as uuidv4 } from 'uuid';

async function registerHandler(request: NextRequest): Promise<NextResponse> {
  try {
    // Parse and validate request body using Zod
    const parseResult = await parseAuthRequest(request, registerRequestSchema);
    
    if (!parseResult.success) {
      return NextResponse.json(parseResult.error, { status: 400 });
    }

    const { email, password, name } = parseResult.data;

    const dynamoClient = new DynamoUsersClient();

    // Check if user already exists
    const existingUser = await dynamoClient.getUserByEmail(email);
    if (existingUser) {
      // Log attempt to register with existing email
      logSecurityEvent('duplicate_registration_attempt', {
        email: '[REDACTED]',
        existingUserId: existingUser.userId,
        ip: request.headers.get('x-forwarded-for') || 'unknown',
      });

      return NextResponse.json(
        {
          success: false,
          message: getErrorMessage('emailExists'),
          error: 'email_exists',
        },
        { status: 409 }
      );
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Generate verification token
    const { token, expiresAt } = generateEmailVerificationToken();

    // Create new user
    const userId = uuidv4();
    const newUser = {
      userId,
      email,
      name,
      role: 'user' as const,
      emailVerified: false,
      passwordHash,
      provider: 'credentials',
      providerId: userId, // Use userId as providerId for credentials
    };

    await dynamoClient.createUser(newUser);

    // Set verification token
    await dynamoClient.setEmailVerificationToken(userId, token, expiresAt);

    // Send verification email
    const verificationUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/auth/verify-email?token=${token}&email=${encodeURIComponent(email)}`;
    
    const emailResult = await emailService.sendEmailVerification({
      name,
      email,
      verificationUrl,
      expiresIn: '24 hours',
    });

    if (!emailResult.success) {
      // Log email sending failure but don't fail the registration
      logError(new Error('Failed to send verification email'), {
        action: 'registration_email_failed',
        userId,
        email: '[REDACTED]',
        error: emailResult.error,
      });

      // User is created but email failed - they can resend verification
      return NextResponse.json(
        {
          success: true,
          message: 'Account created successfully, but we had trouble sending the verification email. You can request a new verification email from the login page.',
          verificationSent: false,
        },
        { status: 201 }
      );
    }

    // Log successful registration
    logSecurityEvent('user_registered', {
      userId,
      email: '[REDACTED]',
      provider: 'credentials',
      ip: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Account created successfully! Please check your email to verify your account before signing in.',
        verificationSent: true,
      },
      { status: 201 }
    );

  } catch (error) {
    logError(error as Error, {
      action: 'registration_failed',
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

// Apply rate limiting to registration endpoint
const rateLimitedHandler = withRateLimit('auth', {
  skipCondition: (request) => {
    // Skip rate limiting for health checks
    return request.url.includes('/health');
  },
});

export async function POST(request: NextRequest) {
  return rateLimitedHandler(request, () => registerHandler(request));
}