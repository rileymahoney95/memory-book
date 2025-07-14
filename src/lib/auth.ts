// NextAuth types - using any for callback parameters due to NextAuth's flexible typing
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { DynamoUsersClient } from './dynamo/users-client';
import { authLogger, logSecurityEvent, logError } from './logger';
import {
  verifyPassword,
  validateEmailFormat,
  sanitizeEmail,
  checkAccountSecurity,
} from './auth/password-utils';

// Validate critical environment variables at startup
function validateEnvironmentVariables() {
  const requiredVars: Record<string, string | undefined> = {
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  };

  // NEXTAUTH_URL is optional - NextAuth can auto-infer it in many cases
  // Only require it explicitly in production if it can't be inferred
  const shouldRequireNextAuthUrl =
    process.env.NODE_ENV === 'production' &&
    !process.env.NEXTAUTH_URL &&
    !process.env.VERCEL_URL; // Vercel provides this automatically

  if (shouldRequireNextAuthUrl) {
    requiredVars.NEXTAUTH_URL = process.env.NEXTAUTH_URL;
  }

  const missingVars = Object.entries(requiredVars)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missingVars.length > 0) {
    authLogger.fatal(
      {
        action: 'env_validation_failed',
        missingVariables: missingVars,
      },
      `Missing required environment variables: ${missingVars.join(', ')}`
    );
    throw new Error(
      `Missing required environment variables: ${missingVars.join(', ')}`
    );
  }

  // Validate NEXTAUTH_SECRET strength
  if (process.env.NEXTAUTH_SECRET && process.env.NEXTAUTH_SECRET.length < 32) {
    authLogger.fatal(
      {
        action: 'weak_secret',
        secretLength: process.env.NEXTAUTH_SECRET.length,
      },
      'NEXTAUTH_SECRET must be at least 32 characters long'
    );
    throw new Error(
      'NEXTAUTH_SECRET must be at least 32 characters long for security'
    );
  }
}

// Call validation at module load
validateEnvironmentVariables();

async function createOrGetUser(
  email: string,
  name: string,
  providerId: string,
  provider: string
): Promise<string> {
  const dynamoClient = new DynamoUsersClient();

  try {
    // First try to get existing user
    const existingUser = await dynamoClient.getUserByEmail(email);

    if (existingUser) {
      authLogger.info(
        {
          action: 'user_signin_existing',
          userId: existingUser.userId,
          provider,
        },
        'Existing user signed in'
      );
      return existingUser.userId;
    }

    // Create new user
    const userId = crypto.randomUUID();
    const newUser = {
      userId,
      email,
      name,
      provider,
      providerId,
      role: 'user' as const,
      emailVerified: provider === 'google', // Google users are automatically verified
      createdAt: new Date().toISOString(),
    };

    await dynamoClient.createUser(newUser);

    authLogger.info(
      {
        action: 'user_created',
        userId,
        provider,
      },
      'New user created successfully'
    );

    return userId;
  } catch (error) {
    logError(error as Error, {
      action: 'user_creation_failed',
      email: '[REDACTED]', // Don't log actual email
      provider,
    });
    throw error;
  }
}

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    CredentialsProvider({
      id: 'credentials',
      name: 'Email and Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          authLogger.warn(
            {
              action: 'credentials_auth_missing_fields',
              hasEmail: !!credentials?.email,
              hasPassword: !!credentials?.password,
            },
            'Credentials authentication: Missing email or password'
          );
          return null;
        }

        try {
          // Sanitize and validate email
          const sanitizedEmail = sanitizeEmail(credentials.email);

          if (!validateEmailFormat(sanitizedEmail)) {
            authLogger.warn(
              {
                action: 'credentials_auth_invalid_email',
                email: '[REDACTED]',
              },
              'Credentials authentication: Invalid email format'
            );
            return null;
          }

          const dynamoClient = new DynamoUsersClient();

          // Get user by email
          const user = await dynamoClient.getUserByEmail(sanitizedEmail);
          if (!user) {
            authLogger.warn(
              {
                action: 'credentials_auth_user_not_found',
                email: '[REDACTED]',
              },
              'Credentials authentication: User not found'
            );
            return null;
          }

          // Check if user has a password (credentials account)
          if (!user.passwordHash) {
            authLogger.warn(
              {
                action: 'credentials_auth_no_password',
                userId: user.userId,
                provider: user.provider,
              },
              'Credentials authentication: User has no password hash'
            );
            return null;
          }

          // Check account security (lockout status)
          const securityCheck = checkAccountSecurity({
            loginAttempts: user.loginAttempts,
            lockoutUntil: user.lockoutUntil,
            emailVerificationSentAt: user.emailVerificationSentAt,
          });

          if (securityCheck.isLocked) {
            await dynamoClient.incrementLoginAttempts(user.userId);

            logSecurityEvent('credentials_auth_account_locked', {
              userId: user.userId,
              email: '[REDACTED]',
              lockoutExpiresAt: securityCheck.lockoutExpiresAt,
            });

            authLogger.warn(
              {
                action: 'credentials_auth_blocked_locked',
                userId: user.userId,
                lockoutExpiresAt: securityCheck.lockoutExpiresAt,
              },
              'Credentials authentication: Account is locked'
            );
            return null;
          }

          // Check email verification
          if (!user.emailVerified) {
            logSecurityEvent('credentials_auth_email_not_verified', {
              userId: user.userId,
              email: '[REDACTED]',
            });

            authLogger.warn(
              {
                action: 'credentials_auth_unverified_email',
                userId: user.userId,
              },
              'Credentials authentication: Email not verified'
            );
            return null;
          }

          // Verify password
          const isValidPassword = await verifyPassword(
            credentials.password,
            user.passwordHash
          );

          if (!isValidPassword) {
            // Increment login attempts on failed password
            await dynamoClient.incrementLoginAttempts(user.userId);

            logSecurityEvent('credentials_auth_invalid_password', {
              userId: user.userId,
              email: '[REDACTED]',
              remainingAttempts: Math.max(
                0,
                (securityCheck.remainingAttempts || 5) - 1
              ),
            });

            authLogger.warn(
              {
                action: 'credentials_auth_password_failed',
                userId: user.userId,
                remainingAttempts: Math.max(
                  0,
                  (securityCheck.remainingAttempts || 5) - 1
                ),
              },
              'Credentials authentication: Invalid password'
            );
            return null;
          }

          // Clear login attempts on successful auth
          if (user.loginAttempts && user.loginAttempts > 0) {
            await dynamoClient.clearLoginAttempts(user.userId);
          }

          // Log successful authentication
          logSecurityEvent('credentials_auth_success', {
            userId: user.userId,
            email: '[REDACTED]',
            provider: 'credentials',
          });

          authLogger.info(
            {
              action: 'credentials_auth_successful',
              userId: user.userId,
              provider: 'credentials',
            },
            'Credentials authentication successful'
          );

          // Return user object for NextAuth
          return {
            id: user.userId,
            email: user.email,
            name: user.name,
            image: user.profilePhoto,
            emailVerified: user.emailVerified,
            provider: 'credentials',
          };
        } catch (error) {
          logError(error as Error, {
            action: 'credentials_auth_error',
            email: '[REDACTED]',
          });

          authLogger.error(
            {
              action: 'credentials_auth_failed',
              error: error,
            },
            'Credentials authentication failed due to error'
          );
          return null;
        }
      },
    }),
  ],

  // Enhanced session configuration for security
  session: {
    strategy: 'jwt' as const,
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours
  },

  // Enhanced JWT configuration
  jwt: {
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  // Security-enhanced cookie configuration
  cookies: {
    sessionToken: {
      name:
        process.env.NODE_ENV === 'production'
          ? '__Secure-next-auth.session-token'
          : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
    callbackUrl: {
      name:
        process.env.NODE_ENV === 'production'
          ? '__Secure-next-auth.callback-url'
          : 'next-auth.callback-url',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
    csrfToken: {
      name:
        process.env.NODE_ENV === 'production'
          ? '__Host-next-auth.csrf-token'
          : 'next-auth.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },

  callbacks: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async signIn({ user, account }: any) {
      try {
        // Handle credentials provider differently (user already authenticated in authorize)
        if (account?.provider === 'credentials') {
          // For credentials, the user is already authenticated and user.id is set
          // No need to create or get user - already done in authorize function
          if (!user.id || !user.email) {
            logSecurityEvent('signin_blocked_credentials_missing_data', {
              hasId: !!user.id,
              hasEmail: !!user.email,
              provider: 'credentials',
            });
            authLogger.warn(
              {
                action: 'signin_blocked',
                reason: 'credentials_missing_data',
                provider: 'credentials',
              },
              'SignIn blocked: Credentials user missing required data'
            );
            return false;
          }

          return true;
        }

        // Handle OAuth providers (Google, etc.)
        if (!user.email || !user.name || !account?.providerAccountId) {
          logSecurityEvent('signin_blocked_missing_data', {
            hasEmail: !!user.email,
            hasName: !!user.name,
            hasProviderId: !!account?.providerAccountId,
            provider: account?.provider,
          });
          authLogger.warn(
            {
              action: 'signin_blocked',
              reason: 'missing_required_data',
              provider: account?.provider,
            },
            'SignIn blocked: Missing required user data'
          );
          return false;
        }

        // Create or get user and store userId for session
        const userId = await createOrGetUser(
          user.email as string,
          user.name as string,
          account.providerAccountId as string,
          account.provider as string || 'unknown'
        );

        // Store userId in user object for session callback
        user.id = userId;

        return true;
      } catch (error) {
        logError(error as Error, {
          action: 'signin_failed',
          provider: account?.provider,
        });
        authLogger.error(
          {
            action: 'signin_error',
            provider: account?.provider,
            err: error,
          },
          'SignIn failed due to error'
        );
        return false;
      }
    },

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async session({ session, token }: any) {
      try {
        // Add userId to session from token
        if (token.sub) {
          session.user.id = token.sub;
        }

        // Security: Don't log actual session content, just metadata
        authLogger.debug(
          {
            action: 'session_created',
            userId: session.user.id,
            hasEmail: !!session.user?.email,
          },
          'Session created successfully'
        );

        return session;
      } catch (error) {
        logError(error as Error, {
          action: 'session_creation_failed',
        });
        authLogger.error(
          {
            action: 'session_error',
            err: error,
          },
          'Session creation failed'
        );
        throw error;
      }
    },

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async jwt({ token, user, account }: any) {
      try {
        // Store additional information in token when user signs in
        if (user?.id) {
          token.sub = user.id;
          token.emailVerified = (user as { emailVerified?: boolean }).emailVerified ?? true; // Default to true for OAuth providers
          token.provider = account?.provider || token.provider;
        }

        return token;
      } catch (error) {
        logError(error as Error, {
          action: 'jwt_processing_failed',
        });
        authLogger.error(
          {
            action: 'jwt_error',
            err: error,
          },
          'JWT processing failed'
        );
        throw error;
      }
    },
  },

  events: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async signIn({ user, account, isNewUser }: any) {
      authLogger.info(
        {
          action: 'user_signin_event',
          userId: user.id,
          provider: account?.provider,
          isNewUser: !!isNewUser,
        },
        'User signed in successfully'
      );
    },

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async signOut({ token }: any) {
      authLogger.info(
        {
          action: 'user_signout_event',
          userId: token?.sub,
        },
        'User signed out'
      );
    },

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async createUser({ user }: any) {
      authLogger.info(
        {
          action: 'user_creation_event',
          userId: user.id,
        },
        'User creation event triggered'
      );
    },

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async updateUser({ user }: any) {
      authLogger.info(
        {
          action: 'user_update_event',
          userId: user.id,
        },
        'User profile updated'
      );
    },

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async linkAccount({ user, account }: any) {
      authLogger.info(
        {
          action: 'account_linked_event',
          userId: user.id,
          provider: account.provider,
        },
        'Account linked to user'
      );
    },
  },

  pages: {
    signIn: '/auth/login',
    error: '/auth/error',
  },

  // Enable debug only in development
  debug: process.env.NODE_ENV === 'development',

  logger: {
    error: (code: unknown, metadata?: unknown) => {
      logError(new Error(`NextAuth Error: ${code}`), {
        action: 'nextauth_error',
        code,
        metadata,
      });
    },
    warn: (code: unknown) => {
      authLogger.warn(
        {
          action: 'nextauth_warning',
          code,
        },
        `NextAuth Warning: ${code}`
      );
    },
    debug: (code: unknown, metadata?: unknown) => {
      // Only log debug in development
      if (process.env.NODE_ENV === 'development') {
        authLogger.debug(
          {
            action: 'nextauth_debug',
            code,
            metadata,
          },
          `NextAuth Debug: ${code}`
        );
      }
    },
  },
};
