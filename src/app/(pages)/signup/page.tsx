import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { redirect } from 'next/navigation';
import SignUpForm from './signup-form';

export default async function SignUpPage() {
  const session = await getServerSession(authOptions);

  // If user is already signed in, redirect to onboarding
  if (session?.user) {
    redirect('/onboarding/welcome');
  }

  return (
    <div className='min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8'>
      <div className='max-w-md w-full space-y-8'>
        <div className='text-center'>
          <h2 className='mt-6 text-3xl font-bold text-gray-900'>
            Create Your Memorial
          </h2>
          <p className='mt-2 text-sm text-gray-600'>
            Join MemoryBook to create a beautiful tribute for your loved one
          </p>
        </div>
        <SignUpForm />
      </div>
    </div>
  );
}
