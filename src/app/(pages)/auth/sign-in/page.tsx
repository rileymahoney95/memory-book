import { getProviders } from 'next-auth/react';
import Image from 'next/image';
import SignInButtons from './sign-in-buttons';

export default async function SignIn() {
  const providers = await getProviders();

  return (
    <div className='flex flex-col items-center justify-center min-h-screen bg-gray-50'>
      <div className='bg-white p-8 rounded-lg shadow-lg w-full max-w-sm'>
        <div className='flex justify-center mb-4'>
          <Image src='/next.svg' alt='Logo' width={50} height={50} />
        </div>

        <h2 className='text-2xl font-bold mb-2 text-center'>Sign in</h2>
        <p className='text-gray-500 text-center mb-6'>
          Access your account securely.
        </p>

        {providers && <SignInButtons providers={providers} />}
      </div>
    </div>
  );
}
