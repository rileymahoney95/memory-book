'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { Heart, AlertCircle, RefreshCw, ArrowLeft, Mail } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function VerificationErrorContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const message = searchParams.get('message');
  const email = searchParams.get('email');
  
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');

  const getErrorDetails = (error: string | null) => {
    switch (error) {
      case 'missing_params':
        return {
          title: 'Invalid Verification Link',
          description: 'The verification link appears to be incomplete or corrupted.',
          showResend: false,
          severity: 'error',
        };
      case 'invalid_token':
        return {
          title: 'Invalid Verification Link',
          description: 'The verification link format is not valid.',
          showResend: false,
          severity: 'error',
        };
      case 'token_not_found':
        return {
          title: 'Verification Link Expired',
          description: 'This verification link has expired or has already been used.',
          showResend: true,
          severity: 'warning',
        };
      case 'email_mismatch':
        return {
          title: 'Invalid Verification Link',
          description: 'This verification link is not valid for the provided email address.',
          showResend: false,
          severity: 'error',
        };
      case 'token_expired':
        return {
          title: 'Verification Link Expired',
          description: 'This verification link has expired. Verification links are valid for 24 hours.',
          showResend: true,
          severity: 'warning',
        };
      case 'internal_error':
        return {
          title: 'Something Went Wrong',
          description: 'We encountered an unexpected error while verifying your email.',
          showResend: true,
          severity: 'error',
        };
      default:
        return {
          title: 'Verification Failed',
          description: 'An error occurred during email verification.',
          showResend: true,
          severity: 'error',
        };
    }
  };

  const errorDetails = getErrorDetails(error);
  
  const handleResendVerification = async () => {
    if (!email) {
      setResendMessage('Email address is required to resend verification.');
      return;
    }

    setIsResending(true);
    setResendMessage('');

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (data.success) {
        setResendMessage('A new verification email has been sent! Please check your inbox.');
      } else {
        setResendMessage(data.message || 'Failed to resend verification email. Please try again.');
      }
    } catch (error) {
      setResendMessage('An error occurred while resending the verification email. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  const getIconColor = () => {
    switch (errorDetails.severity) {
      case 'warning':
        return 'from-yellow-500 to-orange-600';
      case 'error':
      default:
        return 'from-red-500 to-red-600';
    }
  };

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* Main Content */}
      <main className='container flex items-center justify-center min-h-screen py-12'>
        <div className='w-full max-w-md'>
          {/* Back Link */}
          <Link
            href='/auth/login'
            className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-amber-600 transition-colors mb-8'
          >
            <ArrowLeft className='h-4 w-4' />
            Back to Sign In
          </Link>

          {/* Error Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
            <CardHeader className='text-center pb-2'>
              <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r ${getIconColor()}`}>
                <AlertCircle className='h-8 w-8 text-white' />
              </div>
              <CardTitle className='text-2xl font-bold text-gray-900'>
                {errorDetails.title}
              </CardTitle>
              <p className='text-muted-foreground mt-2'>
                {message || errorDetails.description}
              </p>
            </CardHeader>
            <CardContent className='space-y-6'>
              {/* Resend Verification Section */}
              {errorDetails.showResend && email && (
                <div className='space-y-4'>
                  <div className='p-4 bg-blue-50 border border-blue-200 rounded-lg'>
                    <div className='flex items-center gap-2 text-blue-800 mb-2'>
                      <Mail className='h-4 w-4' />
                      <p className='text-sm font-medium'>Need a new verification email?</p>
                    </div>
                    <p className='text-xs text-blue-700 mb-3'>
                      We can send a new verification email to: <strong>{email}</strong>
                    </p>
                    <button
                      onClick={handleResendVerification}
                      disabled={isResending}
                      className='w-full flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
                    >
                      {isResending ? (
                        <>
                          <RefreshCw className='h-4 w-4 animate-spin' />
                          Sending...
                        </>
                      ) : (
                        <>
                          <RefreshCw className='h-4 w-4' />
                          Send New Verification Email
                        </>
                      )}
                    </button>
                  </div>

                  {/* Resend Message */}
                  {resendMessage && (
                    <div className={`p-3 rounded-lg text-sm ${
                      resendMessage.includes('sent') 
                        ? 'bg-green-50 border border-green-200 text-green-800'
                        : 'bg-red-50 border border-red-200 text-red-800'
                    }`}>
                      {resendMessage}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className='space-y-3'>
                <Link
                  href='/auth/login'
                  className='group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transition-all duration-200 shadow-lg'
                >
                  Go to Sign In
                </Link>

                {!errorDetails.showResend && (
                  <Link
                    href='/auth/signup'
                    className='group relative w-full flex justify-center py-3 px-4 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transition-colors'
                  >
                    Create New Account
                  </Link>
                )}

                <Link
                  href='/'
                  className='group relative w-full flex justify-center py-3 px-4 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transition-colors'
                >
                  Go to Home
                </Link>
              </div>

              {/* Support Information */}
              <div className='text-center p-4 bg-gray-50 border border-gray-200 rounded-lg'>
                <p className='text-xs text-gray-600 mb-2'>
                  Need help with your account?
                </p>
                <div className='flex items-center justify-center gap-1 text-xs text-muted-foreground'>
                  <Heart className='h-3 w-3' />
                  <span>Contact our support team for assistance</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Debug Info (Development Only) */}
          {process.env.NODE_ENV === 'development' && error && (
            <div className='mt-4 p-4 bg-red-50 border border-red-200 rounded-md'>
              <p className='text-xs text-red-600 font-mono'>
                Debug Info - Error: {error}
                {email && `, Email: ${email}`}
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Background Decoration */}
      <div className='fixed inset-0 -z-10 overflow-hidden'>
        <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-red-200/30 to-orange-300/30 blur-3xl'></div>
        <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-red-300/30 blur-3xl'></div>
      </div>
    </div>
  );
}

export default function VerificationErrorPage() {
  return (
    <Suspense
      fallback={
        <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 flex items-center justify-center'>
          <div className='text-center'>
            <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600 mx-auto'></div>
            <p className='mt-2 text-sm text-gray-600'>Loading...</p>
          </div>
        </div>
      }
    >
      <VerificationErrorContent />
    </Suspense>
  );
}