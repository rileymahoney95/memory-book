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
    router.push('/auth/sign-in');
  };

  if (activeSession && activeSession.user) {
    return (
      <div className='flex items-center gap-4'>
        <p className='text-sm hidden sm:block'>
          Signed in as {activeSession.user.email}
        </p>
        <button
          onClick={() => signOut()}
          className='px-3 py-1 text-sm border border-amber-500 text-amber-600 hover:bg-amber-50 rounded-md transition-colors'
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className='flex items-center gap-4'>
      <button
        onClick={handleSignIn}
        className='text-sm font-medium hover:text-amber-500 transition-colors'
      >
        Log in
      </button>
      <Button
        onClick={handleSignIn}
        className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
      >
        Get Started
      </Button>
    </div>
  );
}
