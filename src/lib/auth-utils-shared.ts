/**
 * Redirect to login with callback URL preservation
 * @param currentUrl - The current URL to return to after login
 */
export function createLoginRedirectUrl(currentUrl: string): string {
  const encodedCallbackUrl = encodeURIComponent(currentUrl);
  return `/auth/login?callbackUrl=${encodedCallbackUrl}`;
}

/**
 * Get login URL with callback for use in Link components
 * @param currentUrl - The current URL to return to after login
 */
export function getLoginUrlWithCallback(currentUrl: string): string {
  return createLoginRedirectUrl(currentUrl);
}
