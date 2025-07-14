import { getServerSession } from 'next-auth/next';
import { Session } from 'next-auth';
import { authOptions } from './auth';

/**
 * Standardized server-side session validation
 * Returns session if valid, null if invalid
 */
export async function validateServerSession(): Promise<Session | null> {
  try {
    const session = await getServerSession(authOptions);

    // Ensure session has required fields
    if (!session?.user?.email || !session?.user?.id) {
      return null;
    }

    // Check if session is active (if we added security metadata)
    if (session.isActive === false) {
      return null;
    }

    return session;
  } catch (error) {
    console.error(
      'Session validation error:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    return null;
  }
}

/**
 * Standardized authentication check for API routes
 * Throws error if not authenticated
 */
export async function requireAuthentication(): Promise<Session> {
  const session = await validateServerSession();

  if (!session) {
    throw new Error('Authentication required');
  }

  return session;
}

/**
 * Check if user is authenticated (boolean)
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await validateServerSession();
  return session !== null;
}

/**
 * Get authenticated user ID
 * Returns user ID if authenticated, null otherwise
 */
export async function getAuthenticatedUserId(): Promise<string | null> {
  const session = await validateServerSession();
  return session?.user?.id || null;
}

/**
 * Get authenticated user email
 * Returns user email if authenticated, null otherwise
 */
export async function getAuthenticatedUserEmail(): Promise<string | null> {
  const session = await validateServerSession();
  return session?.user?.email || null;
}

/**
 * Standardized client-side session validation
 * Use this in client components
 */
export function validateClientSession(
  session: Session | null
): session is Session {
  return !!(
    session?.user?.email &&
    session?.user?.id &&
    session.isActive !== false
  );
}

/**
 * Create standardized API response for authentication errors
 */
export function createAuthErrorResponse(
  message: string = 'Authentication required'
) {
  return new Response(
    JSON.stringify({
      error: 'Unauthorized',
      message,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 401,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
}

/**
 * Create standardized API response for authorization errors
 */
export function createAuthorizationErrorResponse(
  message: string = 'Insufficient permissions'
) {
  return new Response(
    JSON.stringify({
      error: 'Forbidden',
      message,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 403,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
}

// URL utilities are now in the shared file to avoid client/server bundling issues
export {
  createLoginRedirectUrl,
  getLoginUrlWithCallback,
} from './auth-utils-shared';
