import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { redirect } from 'next/navigation';
import CreateMemorialForm from './create-memorial-form';

export default async function CreateMemorialPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/signup');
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
