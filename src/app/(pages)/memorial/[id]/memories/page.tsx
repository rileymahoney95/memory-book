import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { createLoginRedirectUrl } from '@/lib/auth-utils';
import ThemedMemoryWall from './themed-memory-wall';

// Number of items to load initially
const INITIAL_ITEMS_LIMIT = 12;

export default async function MemoryWallPage({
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

  // Get memorial to check ownership
  const memorialsClient = new DynamoMemorialsClient();
  const memorial = await memorialsClient.getMemorial(memorialId);

  if (!memorial) {
    return (
      <div className='text-center py-16'>
        <h1 className='text-2xl font-bold mb-4'>Memorial Not Found</h1>
        <p>The requested memorial could not be found.</p>
      </div>
    );
  }

  // Check if user is the memorial owner
  const isOwner = session.user.id === memorial.ownerUserId;

  const dynamoClient = new DynamoMediaClient();
  // const response = await dynamoClient.getMediaByMemorial(
  //   memorialId,
  //   INITIAL_ITEMS_LIMIT
  // );
  //
  // const items = response.items;
  // const hasMore = !!response.lastKey;
  // const initialLastKey = response.lastKey;

  const response = await dynamoClient.getMediaWithSocialCounts({
    memorialId,
    userId: session.user.id,
    includeRecentComments: true,
    includeRecentLikes: true,
    limit: INITIAL_ITEMS_LIMIT,
  });

  // console.log('response', response);

  const items = response.media;
  const hasMore = !!response.lastEvaluatedKey;
  const initialLastKey = response.lastEvaluatedKey;

  return (
    <ThemedMemoryWall
      initialItems={items}
      memorialId={memorialId}
      hasMore={hasMore}
      initialLastKey={initialLastKey}
      isOwner={isOwner}
      currentUserId={session.user.id}
      memorial={memorial}
    />
  );
}
