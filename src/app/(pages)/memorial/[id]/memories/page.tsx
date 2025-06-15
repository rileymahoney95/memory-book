import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import Link from 'next/link';
import MediaGalleryClient from './media-gallery-client';
import { createLoginRedirectUrl } from '@/lib/auth-utils';

// Number of items to load initially
const INITIAL_ITEMS_LIMIT = 12;

export default async function MediaGalleryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const memorialId = String(resolvedParams.id);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    const currentUrl = `/memorial/${memorialId}/memories`;
    redirect(createLoginRedirectUrl(currentUrl));
  }

  const dynamoClient = new DynamoMediaClient();
  const response = await dynamoClient.getMediaByMemorial(
    memorialId,
    INITIAL_ITEMS_LIMIT
  );
  const items = response.items;
  const hasMore = !!response.lastKey;
  const initialLastKey = response.lastKey;

  return (
    <div className='max-w-7xl mx-auto p-6'>
      <div className='flex justify-between items-center mb-8'>
        <h1 className='text-2xl font-bold'>Memory Wall</h1>
        <Link
          href={`/memorial/${memorialId}/memories/share`}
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
        <MediaGalleryClient
          initialItems={items}
          memorialId={memorialId}
          hasMore={hasMore}
          initialLastKey={initialLastKey}
        />
      )}
    </div>
  );
}
