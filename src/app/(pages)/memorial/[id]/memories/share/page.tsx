import ThemedSharePage from './themed-page';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';

interface ShareMemoryPageProps {
  id: string;
}

export default async function ShareMemoryPage({
  params,
}: {
  params: Promise<ShareMemoryPageProps>;
}) {
  const { id } = await params;

  // Fetch memorial data to get the firstName
  const memorialsClient = new DynamoMemorialsClient();
  const memorial = await memorialsClient.getMemorial(id);

  // Handle case where memorial doesn't exist
  if (!memorial) {
    return (
      <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 flex items-center justify-center'>
        <div className='text-center'>
          <h1 className='text-2xl font-bold mb-4'>Memorial Not Found</h1>
          <p className='mb-6'>
            The requested memorial could not be found. Please contact the
            administrator.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Page Header */}
      <div className='mb-8'>
        <h1 className='text-3xl font-bold text-gray-900 mb-2'>
          Share a Memory
        </h1>
        <p className='text-lg text-muted-foreground'>
          Share a special memory of {memorial.firstName} that will be treasured
          forever
        </p>
      </div>

      <ThemedSharePage memorialId={id} firstName={memorial.firstName} />
    </>
  );
}
