import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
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

  const dynamoClient = new DynamoMediaClient();
  const response = await dynamoClient.getMediaByMemorial(
    memorialId,
    INITIAL_ITEMS_LIMIT
  );
  const items = response.items;
  const hasMore = !!response.lastKey;
  const initialLastKey = response.lastKey;

  return (
    <ThemedMemoryWall
      initialItems={items}
      memorialId={memorialId}
      hasMore={hasMore}
      initialLastKey={initialLastKey}
    />
  );
}
