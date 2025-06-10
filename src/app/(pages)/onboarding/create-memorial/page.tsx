import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import CreateMemorialForm from './create-memorial-form';

export default async function CreateMemorialPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/signup');
  }

  // Ensure we have a userId from the session
  if (!session.user.id) {
    // If userId is not available, redirect to sign in to trigger user creation
    redirect('/auth/sign-in');
  }

  return (
    <div className='max-w-2xl mx-auto p-6'>
      <div className='mb-8'>
        <h1 className='text-2xl font-bold mb-2'>Create a Memorial</h1>
        <p className='text-gray-600'>Tell us about your loved one</p>
      </div>
      <CreateMemorialForm userId={session.user.id} />
    </div>
  );
}
