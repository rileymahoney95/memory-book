'use client';

import { signIn, signOut, useSession } from 'next-auth/react';
import { Session } from 'next-auth';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

interface AuthButtonsProps {
  session?: Session | null;
}

export default function AuthButtons({ session }: AuthButtonsProps) {
  const { data: clientSession } = useSession();
  const router = useRouter();
  const activeSession = clientSession || session;

  const handleSignIn = () => {
    router.push('/auth/login');
  };

  if (activeSession && activeSession.user) {
    return (
      <div className='flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4'>
        <p className='text-sm text-gray-700'>
          Signed in as{' '}
          <span className='font-medium'>{activeSession.user.email}</span>
        </p>
        <button
          onClick={() => signOut()}
          className='w-full sm:w-auto px-4 py-2 text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors'
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4'>
      <button
        onClick={handleSignIn}
        className='w-full sm:w-auto px-4 py-2 text-sm font-medium text-gray-700 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors'
      >
        Log in
      </button>
      <Button
        onClick={handleSignIn}
        className='w-full sm:w-auto bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 font-medium'
      >
        Get Started
      </Button>
    </div>
  );
}
