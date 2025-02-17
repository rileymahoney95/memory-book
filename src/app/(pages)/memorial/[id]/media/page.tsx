import { DynamoMediaMetadata } from '@/lib/dynamo/dynamo-client';
import MediaDisplay from '@/app/components/media-display/media-display';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { redirect } from 'next/navigation';
import Link from 'next/link';

export default async function MediaGalleryPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    redirect('/api/auth/signin');
  }

  const { id } = await params;

  const memorialId = String(id);
  const dynamoClient = new DynamoMediaMetadata();
  const response = await dynamoClient.getMediaByMemorial(memorialId);
  const items = response.items;

  return (
    <div className='max-w-7xl mx-auto p-6'>
      <div className='flex justify-between items-center mb-8'>
        <h1 className='text-2xl font-bold'>Media Gallery</h1>
        <Link
          href={`/memorial/${memorialId}/media/upload`}
          className='px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors'
        >
          Upload New
        </Link>
      </div>

      {items.length === 0 ? (
        <div className='text-center py-12 text-gray-500'>
          No media uploaded yet
        </div>
      ) : (
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
          {items.map((item, index) => (
            <div key={item.SK} className='aspect-video'>
              <MediaDisplay
                metadata={item}
                priority={index < 6}
                className='h-full'
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
