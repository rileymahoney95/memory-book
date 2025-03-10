import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/utils/date-formatter';
import { headers } from 'next/headers';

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
      <div className='container mx-auto py-10 text-center'>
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

  console.log('memorial', memorial);

  // Check if the memorial is public or if the current user owns it
  const isOwner = session?.user?.id === memorial.ownerUserId;
  const isPublic = memorial.visibility === 'public';

  if (!isPublic && !isOwner) {
    return (
      <div className='container mx-auto py-10 text-center'>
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

  // Add the cover photo as a background style if available
  const coverPhoto = memorial.coverPhotos?.[0];
  const coverPhotoStyle = coverPhoto
    ? {
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.7)), url('${coverPhoto}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : {};

  return (
    <div className='max-w-4xl mx-auto py-10 px-4 sm:px-6 lg:px-8'>
      {paymentSuccessful && (
        <div className='bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-6'>
          <p className='font-bold'>Thank you for your payment!</p>
          <p>Your memorial page is now active.</p>
        </div>
      )}

      {/* Memorial Header */}
      <div
        className='text-center mb-10 py-16 px-8 rounded-lg'
        style={coverPhoto ? coverPhotoStyle : {}}
      >
        <div
          className={`relative w-32 h-32 mx-auto mb-4 rounded-full overflow-hidden bg-white ${
            coverPhoto ? 'border-4 border-white shadow-lg' : ''
          }`}
        >
          {memorial.memorialPhoto ? (
            <Image
              src={memorial.memorialPhoto}
              alt={memorial.name || ''}
              fill
              className='object-cover'
              sizes='(max-width: 768px) 100vw, 128px'
            />
          ) : (
            <div className='w-full h-full flex items-center justify-center bg-gray-200'>
              <span className='text-gray-400'>No Photo</span>
            </div>
          )}
        </div>
        <h1
          className={`text-3xl font-bold mb-2 ${
            coverPhoto ? 'text-white' : 'text-gray-900'
          }`}
        >
          {memorial.name}
        </h1>
        <p className={`${coverPhoto ? 'text-gray-200' : 'text-gray-600'}`}>
          {memorial.dateOfBirth && formatDate(memorial.dateOfBirth)} -{' '}
          {memorial.dateOfDeath && formatDate(memorial.dateOfDeath)}
        </p>
      </div>

      {/* Memorial Content */}
      <div className='grid grid-cols-1 md:grid-cols-3 gap-8'>
        {/* Left Column - Bio */}
        <div className='md:col-span-2'>
          <div className='bg-white rounded-lg shadow-md p-6 mb-6'>
            <h2 className='text-xl font-semibold mb-4'>About</h2>
            <div className='prose max-w-none'>
              {memorial.shortBio ? (
                <p>{memorial.shortBio}</p>
              ) : (
                <p className='text-gray-500 italic'>No biography provided.</p>
              )}
            </div>
          </div>

          {/* Recent Media */}
          {recentMedia.length > 0 && (
            <div className='bg-white rounded-lg shadow-md p-6'>
              <div className='flex justify-between items-center mb-4'>
                <h2 className='text-xl font-semibold'>Recent Media</h2>
                <Link
                  href={`/memorial/${memorial.memorialId}/media`}
                  className='text-blue-600 hover:text-blue-800 text-sm'
                >
                  View All
                </Link>
              </div>
              <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                {recentMedia.map((item) => (
                  <div
                    key={item.mediaId}
                    className='aspect-video relative rounded overflow-hidden'
                  >
                    {item.mediaType === 'image' ? (
                      <div className='bg-gray-200 h-full flex items-center justify-center'>
                        <span className='text-gray-500'>Image</span>
                      </div>
                    ) : (
                      <div className='bg-gray-200 h-full flex items-center justify-center'>
                        <span className='text-gray-500'>Video</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Details */}
        <div>
          <div className='bg-white rounded-lg shadow-md p-6 mb-6'>
            <h2 className='text-xl font-semibold mb-4'>Memorial Details</h2>

            <div className='space-y-4'>
              {memorial.memorialType && (
                <div>
                  <h3 className='text-sm font-medium text-gray-500'>Type</h3>
                  <p className='capitalize'>{memorial.memorialType}</p>
                </div>
              )}

              {memorial.serviceDate && (
                <div>
                  <h3 className='text-sm font-medium text-gray-500'>
                    Service Date
                  </h3>
                  <p>{formatDate(memorial.serviceDate)}</p>
                </div>
              )}

              {memorial.location && (
                <div>
                  <h3 className='text-sm font-medium text-gray-500'>
                    Location
                  </h3>
                  <p>{memorial.location}</p>
                </div>
              )}

              {memorial.serviceUrl && (
                <div>
                  <h3 className='text-sm font-medium text-gray-500'>
                    Service URL
                  </h3>
                  <a
                    href={memorial.serviceUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='text-blue-600 hover:underline'
                  >
                    View Service
                  </a>
                </div>
              )}

              {isOwner && (
                <div className='pt-4 border-t border-gray-200'>
                  <h3 className='text-sm font-medium text-gray-500 mb-2'>
                    Memorial Status
                  </h3>
                  <div className='flex items-center'>
                    <span
                      className={`
                        inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                        ${
                          memorial.paymentInfo?.paymentStatus === 'paid'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }
                      `}
                    >
                      {memorial.paymentInfo?.paymentStatus === 'paid'
                        ? 'Active'
                        : 'Pending Payment'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* New Section for Service Information */}
      {memorial.serviceCaption && (
        <div className='mt-8 bg-gray-50 p-6 rounded-lg'>
          <h2 className='text-xl font-semibold mb-4'>Service Information</h2>

          <div className='mb-4'>
            <p className='italic text-gray-700'>{memorial.serviceCaption}</p>
          </div>

          {memorial.serviceDate && (
            <div className='mb-2'>
              <h3 className='text-sm font-medium text-gray-500'>Date & Time</h3>
              <p>{formatDate(memorial.serviceDate)}</p>
            </div>
          )}

          {memorial.location && (
            <div className='mb-2'>
              <h3 className='text-sm font-medium text-gray-500'>Location</h3>
              <p>{memorial.location}</p>
            </div>
          )}
        </div>
      )}

      {memorial.obituary && (
        <div className='mt-8'>
          <h2 className='text-xl font-semibold mb-4'>Obituary</h2>
          <div className='prose max-w-none'>
            {/* Display obituary with proper formatting */}
            {memorial.obituary.split('\n').map((paragraph, index) => (
              <p key={index} className='mb-4'>
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
