import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import PaymentForm from './payment-form';

export default async function PaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ memorialId: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/auth/signup');
  }

  const resolvedSearchParams = await searchParams;
  if (!resolvedSearchParams.memorialId) {
    redirect('/onboarding/create-memorial');
  }

  return (
    <div className='max-w-2xl mx-auto p-6'>
      <div className='mb-8'>
        <h1 className='text-2xl font-bold mb-2'>Choose Your Plan</h1>
        <p className='text-gray-600'>Select the best option for your needs</p>
      </div>
      <PaymentForm
        userId={session.user.id}
        memorialId={resolvedSearchParams.memorialId}
      />
    </div>
  );
}
