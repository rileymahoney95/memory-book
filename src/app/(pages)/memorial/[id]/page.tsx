import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import Link from 'next/link';
import { EditableMemorialPage } from '@/components/memorial/editable-memorial-page';

export default async function MemorialPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string }>;
}) {
  // Await both params and searchParams
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;

  const session = await getServerSession(authOptions);
  const memorialsClient = new DynamoMemorialsClient();
  const memorial = await memorialsClient.getMemorial(resolvedParams.id);

  // Show success message if redirected from payment
  const paymentSuccessful = resolvedSearchParams.success === 'true';

  if (!memorial) {
    return (
      <div className='text-center'>
        <h1 className='text-2xl font-bold mb-4'>Memorial Not Found</h1>
        <p className='mb-6'>The requested memorial could not be found.</p>

        {/* Show additional info if coming from payment */}
        {paymentSuccessful && (
          <div className='bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded mb-4'>
            <p>
              Your payment was successful, but we&apos;re still setting up your
              memorial. Please check back in a few minutes!
            </p>
          </div>
        )}

        <Link
          href='/'
          className='bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700'
        >
          Return Home
        </Link>
      </div>
    );
  }

  // Check if the memorial is public or if the current user owns it
  const isOwner = session?.user?.id === memorial.ownerUserId;
  const isPublic = memorial.visibility === 'public';

  if (!isPublic && !isOwner) {
    return (
      <div className='text-center'>
        <h1 className='text-2xl font-bold mb-4'>Access Denied</h1>
        <p>You don&apos;t have permission to view this memorial.</p>
      </div>
    );
  }

  // Get a few recent media items to display
  const mediaClient = new DynamoMediaClient();
  const mediaResponse = await mediaClient.getMediaByMemorial(
    memorial.memorialId,
    3
  );
  const recentMedia = mediaResponse.items || [];

  return (
    <>
      {paymentSuccessful && (
        <div className='bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-6'>
          <p className='font-bold'>Thank you for your payment!</p>
          <p>Your memorial page is now active.</p>
        </div>
      )}

      <EditableMemorialPage
        memorial={memorial}
        recentMedia={recentMedia}
        isOwner={isOwner}
        paymentSuccessful={paymentSuccessful}
      />
    </>
  );
}
