import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Heart, ArrowLeft, CheckCircle, Mail, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PageProps {
  searchParams: Promise<{ 
    email?: string;
    callbackUrl?: string;
  }>;
}

export default async function ResetSent({ searchParams }: PageProps) {
  // Await searchParams
  const resolvedSearchParams = await searchParams;
  const { email, callbackUrl = '/' } = resolvedSearchParams;

  // Check if user is already signed in
  const session = await getServerSession(authOptions);
  if (session?.user) {
    redirect(callbackUrl);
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

          {/* Reset Sent Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
            <CardHeader className='text-center pb-2'>
              <div className='mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-green-500 to-green-600'>
                <CheckCircle className='h-8 w-8 text-white' />
              </div>
              <CardTitle className='text-2xl font-bold'>Check your email</CardTitle>
              <p className='text-muted-foreground'>
                Password reset instructions sent
              </p>
            </CardHeader>
            <CardContent className='space-y-6'>
              {/* Success Message */}
              <div className='p-4 bg-green-50 border border-green-200 rounded-md'>
                <div className='flex items-start gap-3'>
                  <Mail className='h-5 w-5 text-green-600 flex-shrink-0 mt-0.5' />
                  <div className='space-y-2'>
                    <p className='text-sm text-green-800 font-medium'>
                      Reset email sent successfully
                    </p>
                    {email && (
                      <p className='text-sm text-green-700'>
                        We&apos;ve sent password reset instructions to <span className='font-medium'>{email}</span>
                      </p>
                    )}
                    <p className='text-sm text-green-700'>
                      Please check your inbox and spam folder for the reset link.
                    </p>
                  </div>
                </div>
              </div>

              {/* Instructions */}
              <div className='p-4 bg-blue-50 border border-blue-200 rounded-md'>
                <div className='flex items-start gap-3'>
                  <Clock className='h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5' />
                  <div className='space-y-2'>
                    <p className='text-sm text-blue-800 font-medium'>
                      Next steps
                    </p>
                    <ul className='text-sm text-blue-700 space-y-1'>
                      <li>1. Check your email for a message from MemoryBook</li>
                      <li>2. Click the &quot;Reset Password&quot; link in the email</li>
                      <li>3. Choose a new strong password</li>
                      <li>4. Sign in with your new password</li>
                    </ul>
                    <p className='text-sm text-blue-700 mt-2'>
                      <strong>Note:</strong> The reset link will expire in 24 hours for security.
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className='space-y-3'>
                <Link
                  href='/auth/login'
                  className='w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg'
                >
                  Return to Sign In
                </Link>
                
                <Link
                  href='/auth/forgot-password'
                  className='w-full flex items-center justify-center gap-2 py-2 px-4 text-amber-600 hover:text-amber-700 font-medium transition-colors'
                >
                  Send another reset email
                </Link>
              </div>

              {/* Troubleshooting */}
              <div className='text-center pt-4'>
                <div className='p-3 bg-amber-50 border border-amber-200 rounded-md'>
                  <p className='text-sm text-amber-800'>
                    <strong>Didn&apos;t receive the email?</strong>
                  </p>
                  <ul className='text-sm text-amber-700 space-y-1 mt-2'>
                    <li>• Check your spam/junk folder</li>
                    <li>• Make sure you entered the correct email</li>
                    <li>• Wait a few minutes, then try again</li>
                  </ul>
                </div>
              </div>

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