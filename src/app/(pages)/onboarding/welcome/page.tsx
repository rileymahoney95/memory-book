import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { redirect } from 'next/navigation';
import Link from 'next/link';

export default async function WelcomePage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/signup');
  }

  return (
    <div className='min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8'>
      <div className='max-w-md w-full text-center'>
        <h1 className='text-3xl font-bold mb-4'>Welcome to MemoryBook</h1>
        <p className='text-gray-600 mb-8'>
          Let&apos;s create a beautiful memorial for your loved one
        </p>
        <Link
          href='/onboarding/create-memorial'
          className='inline-block bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700'
        >
          Create My First Memorial
        </Link>
      </div>
    </div>
  );
}
