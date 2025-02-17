'use client';

import { signIn, signOut, useSession } from 'next-auth/react';
import { Session } from 'next-auth';

interface AuthButtonsProps {
  session?: Session | null;
}

export default function AuthButtons({ session }: AuthButtonsProps) {
  const { data: clientSession } = useSession();
  const activeSession = clientSession || session;

  if (activeSession && activeSession.user) {
    return (
      <div className='flex items-center gap-4'>
        <p className='text-sm'>Signed in as {activeSession.user.email}</p>
        <button
          onClick={() => signOut()}
          className='bg-red-500 text-white px-3 py-1 rounded'
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => signIn()}
      className='bg-purple-500 text-white px-4 py-2 rounded-full hover:bg-purple-600'
    >
      Sign in
    </button>
  );
}
