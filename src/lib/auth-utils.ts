// Re-export server-side utilities
export {
  validateServerSession,
  requireAuthentication,
  isAuthenticated,
  getAuthenticatedUserId,
  getAuthenticatedUserEmail,
  validateClientSession,
  createAuthErrorResponse,
  createAuthorizationErrorResponse,
} from './auth-utils-server';

// Re-export shared utilities
export {
  createLoginRedirectUrl,
  getLoginUrlWithCallback,
} from './auth-utils-shared';

// Re-export client-side utilities
export { redirectToLogin, useAuthRedirect } from './auth-utils-client';
