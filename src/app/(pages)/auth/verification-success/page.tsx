'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';
import { Heart, CheckCircle, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function VerificationSuccessContent() {
  const searchParams = useSearchParams();
  const message = searchParams.get('message') || 'Email verified successfully! You can now sign in to your account.';

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* Main Content */}
      <main className='container flex items-center justify-center min-h-screen py-12'>
        <div className='w-full max-w-md'>
          {/* Success Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
            <CardHeader className='text-center pb-2'>
              <div className='mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-green-500 to-emerald-600'>
                <CheckCircle className='h-8 w-8 text-white' />
              </div>
              <CardTitle className='text-2xl font-bold text-gray-900'>
                Email Verified!
              </CardTitle>
              <p className='text-muted-foreground mt-2'>
                {message}
              </p>
            </CardHeader>
            <CardContent className='space-y-6'>
              {/* Action Buttons */}
              <div className='space-y-3'>
                <Link
                  href='/auth/login'
                  className='group relative w-full flex items-center justify-center gap-2 py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transition-all duration-200 shadow-lg'
                >
                  Sign In to Your Account
                  <ArrowRight className='h-4 w-4 group-hover:translate-x-1 transition-transform' />
                </Link>

                <Link
                  href='/'
                  className='group relative w-full flex justify-center py-3 px-4 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transition-colors'
                >
                  Go to Home
                </Link>
              </div>

              {/* Welcome Message */}
              <div className='text-center p-4 bg-green-50 border border-green-200 rounded-lg'>
                <div className='flex items-center justify-center gap-2 text-green-800'>
                  <Heart className='h-4 w-4' />
                  <p className='text-sm font-medium'>
                    Welcome to MemoryBook
                  </p>
                </div>
                <p className='text-xs text-green-700 mt-1'>
                  Your account is ready to help you create meaningful memorials
                </p>
              </div>

              {/* Security Note */}
              <div className='text-center'>
                <div className='flex items-center justify-center gap-1 text-xs text-muted-foreground'>
                  <Heart className='h-3 w-3' />
                  <span>Secure</span>
                  <span>•</span>
                  <span>Private</span>
                  <span>•</span>
                  <span>Respectful</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Background Decoration */}
      <div className='fixed inset-0 -z-10 overflow-hidden'>
        <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-green-200/30 to-emerald-300/30 blur-3xl'></div>
        <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-emerald-200/30 to-green-300/30 blur-3xl'></div>
      </div>
    </div>
  );
}

export default function VerificationSuccessPage() {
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
      <VerificationSuccessContent />
    </Suspense>
  );
}