import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Heart, ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import CreateMemorialForm from './create-memorial-form';

export default async function CreateMemorialPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/auth/signup');
  }

  // Ensure we have a userId from the session
  if (!session.user.id) {
    // If userId is not available, redirect to login to trigger user creation
    redirect('/auth/login');
  }

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* Main Content */}
      <main className='container py-6 sm:py-12 px-4 sm:px-6 lg:px-8'>
        <div className='max-w-4xl mx-auto'>
          {/* Back to Welcome Link */}
          {/* <Link
            href='/onboarding/welcome'
            className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-amber-600 transition-colors mb-8'
          >
            <ArrowLeft className='h-4 w-4' />
            Back to welcome
          </Link> */}

          {/* Header Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur mb-6 sm:mb-8'>
            <CardHeader className='text-center px-4 sm:px-6'>
              <div className='mx-auto mb-4 flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-600'>
                <Heart className='h-6 w-6 sm:h-8 sm:w-8 text-white' />
              </div>
              <CardTitle className='text-xl sm:text-2xl md:text-3xl font-bold break-words'>
                Create a Memorial
              </CardTitle>
              <p className='text-muted-foreground text-sm sm:text-base md:text-lg'>
                Let's create a beautiful tribute to honor your loved one. We'll
                guide you through each step.
              </p>
            </CardHeader>
          </Card>

          {/* Form Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
            <CardContent className='p-4 sm:p-6 md:p-8'>
              <CreateMemorialForm userId={session.user.id} />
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
