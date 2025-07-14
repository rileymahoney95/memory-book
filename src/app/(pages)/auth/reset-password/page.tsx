import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Heart, ArrowLeft, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import ResetPasswordForm from '@/components/auth/reset-password-form';

interface PageProps {
  searchParams: Promise<{ 
    token?: string; 
    email?: string;
    callbackUrl?: string;
  }>;
}

export default async function ResetPassword({ searchParams }: PageProps) {
  // Await searchParams
  const resolvedSearchParams = await searchParams;
  const { token, email, callbackUrl = '/' } = resolvedSearchParams;

  // Check if user is already signed in
  const session = await getServerSession(authOptions);
  if (session?.user) {
    redirect(callbackUrl);
  }

  // Validate required parameters
  if (!token || !email) {
    return (
      <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
        <main className='container flex items-center justify-center min-h-[calc(100vh-4rem)] py-12'>
          <div className='w-full max-w-md'>
            {/* Back to Home Link */}
            <Link
              href='/'
              className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-amber-600 transition-colors mb-8'
            >
              <ArrowLeft className='h-4 w-4' />
              Back to home
            </Link>

            {/* Error Card */}
            <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
              <CardHeader className='text-center pb-2'>
                <div className='mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-red-500 to-red-600'>
                  <AlertCircle className='h-8 w-8 text-white' />
                </div>
                <CardTitle className='text-2xl font-bold'>Invalid Reset Link</CardTitle>
                <p className='text-muted-foreground'>
                  This password reset link is invalid or incomplete
                </p>
              </CardHeader>
              <CardContent className='space-y-6'>
                <div className='p-4 bg-red-50 border border-red-200 rounded-md'>
                  <div className='flex items-start gap-2'>
                    <AlertCircle className='h-4 w-4 text-red-600 flex-shrink-0 mt-0.5' />
                    <div className='space-y-2'>
                      <p className='text-sm text-red-800 font-medium'>
                        Missing required parameters
                      </p>
                      <p className='text-sm text-red-700'>
                        The password reset link you used is missing required information. This usually happens when:
                      </p>
                      <ul className='text-sm text-red-700 space-y-1 ml-4'>
                        <li>• The link was copied incorrectly</li>
                        <li>• The email was forwarded or modified</li>
                        <li>• The link has been corrupted</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className='space-y-3'>
                  <Link
                    href='/auth/forgot-password'
                    className='w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg'
                  >
                    Request New Reset Link
                  </Link>
                  
                  <Link
                    href='/auth/login'
                    className='w-full flex items-center justify-center gap-2 py-2 px-4 text-amber-600 hover:text-amber-700 font-medium transition-colors'
                  >
                    Return to Sign In
                  </Link>
                </div>

                {/* Footer Links */}
                <div className='text-center pt-4'>
                  <div className='flex items-center justify-center gap-1 text-sm text-muted-foreground'>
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
          <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-amber-200/30 to-orange-300/30 blur-3xl'></div>
          <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-amber-300/30 blur-3xl'></div>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* Main Content */}
      <main className='container flex items-center justify-center min-h-[calc(100vh-4rem)] py-12'>
        <div className='w-full max-w-md'>
          {/* Back to Home Link */}
          <Link
            href='/'
            className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-amber-600 transition-colors mb-8'
          >
            <ArrowLeft className='h-4 w-4' />
            Back to home
          </Link>

          {/* Reset Password Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
            <CardHeader className='text-center pb-2'>
              <div className='mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-600'>
                <Heart className='h-8 w-8 text-white' />
              </div>
              <CardTitle className='text-2xl font-bold'>Create new password</CardTitle>
              <p className='text-muted-foreground'>
                Choose a strong password for your account
              </p>
            </CardHeader>
            <CardContent className='space-y-6'>
              {/* Reset Password Form */}
              <ResetPasswordForm token={token} email={email} />

              {/* Footer Links */}
              <div className='text-center space-y-4'>
                <p className='text-sm text-muted-foreground'>
                  By using our services, you agree to our{' '}
                  <Link
                    href='/privacy'
                    className='text-amber-600 hover:text-amber-700 underline'
                  >
                    Privacy Policy
                  </Link>{' '}
                  and{' '}
                  <Link
                    href='/terms-of-service'
                    className='text-amber-600 hover:text-amber-700 underline'
                  >
                    Terms of Service
                  </Link>
                </p>

                <div className='flex items-center justify-center gap-1 text-sm text-muted-foreground'>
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
        <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-amber-200/30 to-orange-300/30 blur-3xl'></div>
        <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-amber-300/30 blur-3xl'></div>
      </div>
    </div>
  );
}