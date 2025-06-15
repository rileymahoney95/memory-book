import { getProviders } from 'next-auth/react';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Heart, ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import SignInButtons from './sign-in-buttons';

export default async function SignIn() {
  // Check if user is already signed in
  const session = await getServerSession(authOptions);
  if (session?.user) {
    redirect('/');
  }

  const providers = await getProviders();

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* Header */}
      <header className='border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60'>
        <div className='container flex h-16 items-center justify-between'>
          <Link href='/' className='flex items-center gap-2'>
            <Heart className='h-6 w-6 text-amber-500' />
            <span className='text-xl font-semibold'>MemoryBook</span>
          </Link>
          <nav className='hidden md:flex items-center gap-6'>
            <Link
              href='/#features'
              className='text-sm font-medium hover:text-amber-500 transition-colors'
            >
              Features
            </Link>
            <Link
              href='/#how-it-works'
              className='text-sm font-medium hover:text-amber-500 transition-colors'
            >
              How It Works
            </Link>
            <Link
              href='/#testimonials'
              className='text-sm font-medium hover:text-amber-500 transition-colors'
            >
              Testimonials
            </Link>
            <Link
              href='/#pricing'
              className='text-sm font-medium hover:text-amber-500 transition-colors'
            >
              Pricing
            </Link>
            <Link
              href='/contact'
              className='text-sm font-medium hover:text-amber-500 transition-colors'
            >
              Contact
            </Link>
          </nav>
          <div className='flex items-center gap-4'>
            <Link
              href='/signup'
              className='text-sm font-medium hover:text-amber-500 transition-colors'
            >
              Sign up
            </Link>
            <Link
              href='/signup'
              className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-all'
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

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

          {/* Sign In Card */}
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
              {providers && <SignInButtons providers={providers} />}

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
                    href='/terms'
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
                href='/signup'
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
