import MemorialNav from '@/components/navigation/memorial-nav';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import Image from 'next/image';
import { formatDate } from '@/lib/utils/date-formatter';

export default async function MemorialLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  // Fetch the memorial data to use in the layout
  const memorialsClient = new DynamoMemorialsClient();
  const resolvedParams = await params;
  const memorial = await memorialsClient.getMemorial(resolvedParams.id);

  // Handle case where memorial doesn't exist
  if (!memorial) {
    return <div className='min-h-screen bg-gray-50'>{children}</div>;
  }

  // Use S3 keys instead of stored presigned URLs
  // This routes through our caching system and survives credential rotation
  const coverPhotoKey = memorial.coverPhotoKeys?.[0];
  const coverPhoto = coverPhotoKey ? `/api/media/${coverPhotoKey}` : null;

  const mainPhotoKey = memorial.memorialPhotoKey;
  const mainPhoto = mainPhotoKey ? `/api/media/${mainPhotoKey}` : null;

  const heroStyle = coverPhoto
    ? { backgroundImage: `url('${coverPhoto}')` }
    : { background: 'linear-gradient(to bottom, #f0f4f8, #d9e2ec)' };

  // Format the name for display
  const fullName = [memorial.firstName, memorial.middleName, memorial.lastName]
    .filter(Boolean)
    .join(' ');

  // Format location
  const location = memorial.location
    ? `• ${memorial.location.split(',')[0]}`
    : '';

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* <div className='max-w-6xl mx-auto bg-white shadow-sm'> */}
        {/* Hero Banner - Now uses cached URLs */}
        <div className='w-full h-80 bg-cover bg-center' style={heroStyle}></div>

        {/* Memorial Header */}
        <div className='relative text-center -mt-20 mb-8'>
          <div className='relative w-36 h-36 mx-auto mb-4 rounded-full overflow-hidden bg-white border-4 border-white shadow-md'>
            {mainPhoto ? (
              <Image
                src={mainPhoto}
                alt={fullName}
                fill
                className='object-cover'
                sizes='144px'
              />
            ) : (
              <div className='w-full h-full flex items-center justify-center bg-gray-200'>
                <span className='text-gray-500'>Photo</span>
              </div>
            )}
          </div>

          <h1 className='text-3xl font-bold text-gray-900 mb-1'>{fullName}</h1>

          <p className='text-gray-600 mb-2'>
            {memorial.dateOfBirth && formatDate(memorial.dateOfBirth)} —{' '}
            {memorial.dateOfDeath && formatDate(memorial.dateOfDeath)}{' '}
            {location}
          </p>

          {memorial.shortBio && (
            <p className='italic text-gray-600 max-w-md mx-auto text-sm mb-4'>
              &quot;{memorial.shortBio}&quot;
            </p>
          )}
        </div>

        {/* Navigation - centered */}
        <div className='border-t border-b border-gray-200'>
          <div className='flex justify-center'>
            <MemorialNav />
          </div>
        </div>

        {/* Main Content */}
        <div className='pt-6 pb-12 max-w-7xl mx-auto px-4 sm:px-6'>
          {children}
        </div>
      {/* </div> */}
    </div>
  );
}
