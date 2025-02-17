'use client';

import { signIn } from 'next-auth/react';
import { ClientSafeProvider } from 'next-auth/react';

interface SignInButtonsProps {
  providers: Record<string, ClientSafeProvider>;
}

export default function SignInButtons({ providers }: SignInButtonsProps) {
  const handleSignIn = (providerId: string) => {
    signIn(providerId, {
      callbackUrl: '/',
    });
  };

  return (
    <>
      {Object.values(providers).map((provider) => (
        <button
          key={provider.id}
          onClick={() => handleSignIn(provider.id)}
          className='w-full flex items-center justify-center px-4 py-2 mb-3 text-white bg-blue-600 rounded-md hover:bg-blue-700'
        >
          Sign in with {provider.name}
        </button>
      ))}
    </>
  );
}
