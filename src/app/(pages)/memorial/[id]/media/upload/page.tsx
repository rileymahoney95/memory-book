import UploadPageClient from './upload-client';

export default async function UploadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <UploadPageClient memorialId={id} />;
}
