import { getProviders } from 'next-auth/react';
// import { getServerSession } from 'next-auth';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Heart, ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import SignInButtons from './sign-in-buttons';

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  // Await searchParams
  const resolvedSearchParams = await searchParams;
  const callbackUrl = resolvedSearchParams.callbackUrl || '/';

  // Check if user is already signed in
  const session = await getServerSession(authOptions);
  if (session?.user) {
    redirect(callbackUrl);
  }

  const providers = await getProviders();
  // const providers = null; // Server-side provider fetching not needed with static config

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* Main Content */}
      <main className='container flex items-center justify-center min-h-[calc(100vh-4rem)] py-12'>
        <div className='w-full max-w-md'>
          {/* Back to Home Link */}
          <Link
            href={callbackUrl !== '/' ? callbackUrl : '/'}
            className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-amber-600 transition-colors mb-8'
          >
            <ArrowLeft className='h-4 w-4' />
            {callbackUrl !== '/' ? 'Back to page' : 'Back to home'}
          </Link>

          {/* Login Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
            <CardHeader className='text-center pb-2'>
              <div className='mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-600'>
                <Heart className='h-8 w-8 text-white' />
              </div>
              <CardTitle className='text-2xl font-bold'>Welcome back</CardTitle>
              <p className='text-muted-foreground'>
                Continue your journey of remembrance
              </p>
            </CardHeader>
            <CardContent className='space-y-6'>
              {/* NextAuth Providers */}
              {providers && Object.keys(providers).length > 0 ? (
                <SignInButtons
                  providers={providers}
                  callbackUrl={callbackUrl}
                />
              ) : (
                <div className='text-center p-4 bg-amber-50 border border-amber-200 rounded-lg'>
                  <p className='text-amber-800 text-sm'>
                    Authentication is temporarily unavailable. Please try again in a few moments.
                  </p>
                </div>
              )}

              {/* Footer Links */}
              <div className='text-center space-y-4'>
                <p className='text-sm text-muted-foreground'>
                  By signing in, you agree to our{' '}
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

          {/* Sign Up Link */}
          <div className='mt-6 text-center'>
            <p className='text-sm text-muted-foreground'>
              New to MemoryBook?{' '}
              <Link
                href='/auth/signup'
                className='font-medium text-amber-600 hover:text-amber-700'
              >
                Create your first memorial
              </Link>
            </p>
          </div>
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
