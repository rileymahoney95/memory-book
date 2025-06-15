'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { createLoginRedirectUrl } from './auth-utils-shared';

/**
 * Redirect to login with callback URL preservation (client-side)
 * @param currentUrl - Optional current URL, defaults to window.location.pathname
 */
export function redirectToLogin(currentUrl?: string): void {
  if (typeof window === 'undefined') {
    throw new Error('redirectToLogin can only be used on the client side');
  }

  const callbackUrl =
    currentUrl || window.location.pathname + window.location.search;
  const loginUrl = createLoginRedirectUrl(callbackUrl);
  window.location.href = loginUrl;
}

/**
 * Custom hook for handling authentication redirects in client components
 * @returns Object with redirectToLogin function and current URL
 */
export function useAuthRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const redirectToLoginFromHook = useCallback(() => {
    const currentUrl =
      pathname + (searchParams.toString() ? `?${searchParams.toString()}` : '');
    const loginUrl = createLoginRedirectUrl(currentUrl);
    router.push(loginUrl);
  }, [router, pathname, searchParams]);

  const getCurrentUrl = useCallback(() => {
    return (
      pathname + (searchParams.toString() ? `?${searchParams.toString()}` : '')
    );
  }, [pathname, searchParams]);

  return {
    redirectToLogin: redirectToLoginFromHook,
    getCurrentUrl,
    getLoginUrl: () => createLoginRedirectUrl(getCurrentUrl()),
  };
}
