'use client';

import { signIn } from 'next-auth/react';
import Image from 'next/image';

export default function SignUpForm() {
  const handleGoogleSignUp = () => {
    signIn('google', {
      callbackUrl: '/onboarding/welcome',
    });
  };

  return (
    <div className='mt-8 space-y-6'>
      <button
        onClick={handleGoogleSignUp}
        className='w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50'
      >
        <Image
          src='/image.png'
          alt='Google logo'
          width={20}
          height={20}
          className='mr-2'
        />
        Continue with Google
      </button>

      <div className='mt-6'>
        <p className='text-xs text-center text-gray-600'>
          By signing up, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  );
}
