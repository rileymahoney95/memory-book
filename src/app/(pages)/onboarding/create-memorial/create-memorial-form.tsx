'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import MemorialPhotoUpload from '@/app/components/memorial-photo-upload/memorial-photo-upload';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';
import Link from 'next/link';
import {
  MemorialStatus,
  MemorialVisibility,
} from '@/app/constants/memorial.constants';

interface CreateMemorialFormProps {
  userId: string;
}

export default function CreateMemorialForm({
  userId,
}: CreateMemorialFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [isPublic, setIsPublic] = useState(false);

  const [memorialId, setMemorialId] = useState<string | null>(null);
  const [mainPhotoUrl, setMainPhotoUrl] = useState<string | null>(null);
  const [coverPhotoUrls, setCoverPhotoUrls] = useState<string[]>([]);
  const [memorialDetails, setMemorialDetails] =
    useState<Partial<MemorialRecord> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadsInProgress, setUploadsInProgress] = useState(0);

  const [serviceCaption, setServiceCaption] = useState('');
  const [serviceDate, setServiceDate] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [obituary, setObituary] = useState('');

  // Generate default service caption when we have memorial details
  useEffect(() => {
    if (memorialDetails?.firstName) {
      setServiceCaption(
        `We invite you to join us as we come together to celebrate ${memorialDetails.firstName}'s life. Your presence would mean a great deal to us as we remember and honor the legacy of a remarkable friend.`
      );
    }
  }, [memorialDetails]);

  const handleFirstStepSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const firstName = formData.get('firstName') as string;
    const middleName = formData.get('middleName') as string;
    const lastName = formData.get('lastName') as string;

    const memorialData: Partial<MemorialRecord> = {
      firstName,
      middleName: middleName || undefined,
      lastName,
      dateOfBirth: formData.get('birthDate') as string,
      dateOfDeath: formData.get('deathDate') as string,
      shortBio: formData.get('shortBio') as string,
      ownerUserId: userId,
      slug: `${firstName.toLowerCase()}-${lastName.toLowerCase()}`.replace(
        /\s+/g,
        '-'
      ),
      status: MemorialStatus.ACTIVE,
      visibility: isPublic
        ? MemorialVisibility.PUBLIC
        : MemorialVisibility.PRIVATE,
      memorialType: 'virtual',
    };

    try {
      const response = await fetch('/api/memorial/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(memorialData),
      });

      if (!response.ok) throw new Error('Failed to create memorial');

      const data = await response.json();
      setMemorialId(data.memorialId);
      setMemorialDetails(memorialData);
      setCurrentStep(2);
    } catch (error) {
      console.error('Error creating memorial:', error);
      setError('There was a problem creating the memorial. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSecondStepSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      // Update the memorial with photo URLs if we have any
      if (mainPhotoUrl || coverPhotoUrls.some((url) => url)) {
        const response = await fetch(`/api/memorial/${memorialId}/update`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            memorialPhoto: mainPhotoUrl,
            coverPhotos: coverPhotoUrls,
          }),
        });

        if (!response.ok) throw new Error('Failed to update memorial photos');
      }

      // Proceed to service information step
      setCurrentStep(3);
    } catch (error) {
      console.error('Error updating memorial photos:', error);
      setError('There was a problem saving your photos. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleServiceInfoSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      // Combine location name and address
      const location =
        locationName && locationAddress
          ? `${locationName}, ${locationAddress}`
          : locationName || locationAddress;

      // Update the memorial with service information
      const response = await fetch(`/api/memorial/${memorialId}/update`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceCaption,
          serviceDate,
          location,
          obituary,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.error || 'Failed to update service information'
        );
      }

      // Navigate to payment
      router.push(`/onboarding/payment?memorialId=${memorialId}`);
    } catch (error) {
      console.error('Error updating service information:', error);
      setError(
        'There was a problem saving the service information. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 1: Basic memorial information
  if (currentStep === 1) {
    return (
      <form onSubmit={handleFirstStepSubmit} className='space-y-6'>
        {error && (
          <div className='bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded'>
            <p>{error}</p>
          </div>
        )}

        <div className='space-y-6'>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            <div>
              <label
                htmlFor='firstName'
                className='block text-sm font-medium text-gray-700'
              >
                First Name
              </label>
              <input
                type='text'
                name='firstName'
                id='firstName'
                required
                className='mt-1 block w-full rounded-md border border-gray-300 px-3 py-2'
              />
            </div>
            <div>
              <label
                htmlFor='middleName'
                className='block text-sm font-medium text-gray-700'
              >
                Middle Name (Optional)
              </label>
              <input
                type='text'
                name='middleName'
                id='middleName'
                className='mt-1 block w-full rounded-md border border-gray-300 px-3 py-2'
              />
            </div>
            <div>
              <label
                htmlFor='lastName'
                className='block text-sm font-medium text-gray-700'
              >
                Last Name
              </label>
              <input
                type='text'
                name='lastName'
                id='lastName'
                required
                className='mt-1 block w-full rounded-md border border-gray-300 px-3 py-2'
              />
            </div>
          </div>

          <div className='grid grid-cols-2 gap-4'>
            <div>
              <label
                htmlFor='birthDate'
                className='block text-sm font-medium text-gray-700'
              >
                Date of Birth
              </label>
              <input
                type='date'
                name='birthDate'
                id='birthDate'
                required
                className='mt-1 block w-full rounded-md border border-gray-300 px-3 py-2'
              />
            </div>
            <div>
              <label
                htmlFor='deathDate'
                className='block text-sm font-medium text-gray-700'
              >
                Date of Passing
              </label>
              <input
                type='date'
                name='deathDate'
                id='deathDate'
                required
                className='mt-1 block w-full rounded-md border border-gray-300 px-3 py-2'
              />
            </div>
          </div>

          <div>
            <label
              htmlFor='shortBio'
              className='block text-sm font-medium text-gray-700'
            >
              Brief Biography
            </label>
            <textarea
              name='shortBio'
              id='shortBio'
              rows={4}
              className='mt-1 block w-full rounded-md border border-gray-300 px-3 py-2'
            />
          </div>
        </div>

        <div className='pt-4 border-t border-gray-200'>
          <div className='flex items-start'>
            <div className='flex items-center h-5'>
              <input
                id='isPublic'
                name='isPublic'
                type='checkbox'
                checked={isPublic}
                onChange={(e) => {
                  setIsPublic(e.target.checked);
                }}
                className='h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500'
              />
            </div>
            <div className='ml-3 text-sm'>
              <label htmlFor='isPublic' className='font-medium text-gray-700'>
                Make this memorial public
              </label>
              <p className='text-gray-500'>
                Public memorials will be visible to anyone who visits the site
                and can be found in search results. By making this memorial
                public, you agree to our{' '}
                <Link
                  href='/terms-of-service'
                  className='text-blue-600 hover:underline'
                  target='_blank'
                >
                  Terms of Service
                </Link>
                .
              </p>
            </div>
          </div>
        </div>

        <button
          type='submit'
          disabled={isSubmitting}
          className='w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50'
        >
          {isSubmitting ? 'Creating...' : 'Continue to Photos'}
        </button>
      </form>
    );
  }

  // Step 2: Main and cover photos
  if (currentStep === 2) {
    return (
      <form
        onSubmit={handleSecondStepSubmit}
        className='space-y-6'
        noValidate
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
          }
        }}
      >
        {error && (
          <div className='bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded'>
            <p>{error}</p>
          </div>
        )}

        <div className='mb-4'>
          <h2 className='text-xl font-bold'>Add Photos</h2>
        </div>

        <div className='space-y-6'>
          <div>
            <label className='block text-sm font-medium text-gray-700 mb-2'>
              Main Photo
            </label>
            <MemorialPhotoUpload
              memorialId={memorialId!}
              isMainPhoto={true}
              onUploadComplete={(url) => {
                setMainPhotoUrl(url);
                setUploadsInProgress((prev) => prev - 1);
              }}
              onError={(error) => {
                setError(error);
                setUploadsInProgress((prev) => prev - 1);
              }}
              onUploadStart={() => {
                setUploadsInProgress((prev) => prev + 1);
              }}
            />
            <p className='mt-2 text-sm text-gray-500'>
              This photo will be displayed prominently on your memorial page.
            </p>
          </div>

          <div>
            <label className='block text-sm font-medium text-gray-700 mb-2'>
              Cover Photos
            </label>
            <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4'>
              {[0, 1, 2, 3, 4].map((index) => (
                <MemorialPhotoUpload
                  key={index}
                  memorialId={memorialId!}
                  isMainPhoto={false}
                  coverIndex={index}
                  onUploadComplete={(url) => {
                    setCoverPhotoUrls((prev) => {
                      const updated = [...prev];
                      updated[index] = url;
                      return updated;
                    });
                    setUploadsInProgress((prev) => prev - 1);
                  }}
                  onError={(error) => {
                    setError(error);
                    setUploadsInProgress((prev) => prev - 1);
                  }}
                  onUploadStart={() => {
                    setUploadsInProgress((prev) => prev + 1);
                  }}
                />
              ))}
            </div>
            <p className='mt-2 text-sm text-gray-500'>
              Cover photos will be used as background images for your memorial.
            </p>
          </div>
        </div>

        <div className='flex justify-between'>
          <button
            type='button'
            onClick={() => setCurrentStep(1)}
            className='px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50'
          >
            Back
          </button>
          <button
            type='submit'
            disabled={isSubmitting || uploadsInProgress > 0}
            className='px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50'
          >
            {isSubmitting
              ? 'Saving...'
              : uploadsInProgress > 0
              ? `Uploading (${uploadsInProgress} in progress)...`
              : 'Continue to Service Information'}
          </button>
        </div>
      </form>
    );
  }

  // New Step 3 - Service Information
  return (
    <form onSubmit={handleServiceInfoSubmit} className='space-y-6'>
      {error && (
        <div className='bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded'>
          <p>{error}</p>
        </div>
      )}

      <div className='bg-white shadow rounded-lg p-6'>
        <h2 className='text-xl font-semibold text-gray-800 mb-6'>
          Service Information (Optional)
        </h2>

        <div className='space-y-4'>
          <div>
            <label
              htmlFor='serviceCaption'
              className='block text-sm font-medium text-gray-700 mb-2'
            >
              Service Caption
            </label>
            <textarea
              id='serviceCaption'
              value={serviceCaption}
              onChange={(e) => setServiceCaption(e.target.value)}
              className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
              rows={4}
            />
          </div>

          <div>
            <label
              htmlFor='serviceDate'
              className='block text-sm font-medium text-gray-700 mb-2'
            >
              Service Date & Time
            </label>
            <input
              type='datetime-local'
              id='serviceDate'
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
              className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
            />
          </div>

          <div>
            <label
              htmlFor='locationName'
              className='block text-sm font-medium text-gray-700 mb-2'
            >
              Location Name
            </label>
            <input
              type='text'
              id='locationName'
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="e.g., St. Mary's Church"
              className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
            />
          </div>

          <div>
            <label
              htmlFor='locationAddress'
              className='block text-sm font-medium text-gray-700 mb-2'
            >
              Location Address
            </label>
            <input
              type='text'
              id='locationAddress'
              value={locationAddress}
              onChange={(e) => setLocationAddress(e.target.value)}
              placeholder='e.g., 123 Main St, Anytown, CA 12345'
              className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
            />
          </div>

          <div>
            <label
              htmlFor='obituary'
              className='block text-sm font-medium text-gray-700 mb-2'
            >
              Obituary
            </label>
            <textarea
              id='obituary'
              value={obituary}
              onChange={(e) => setObituary(e.target.value)}
              className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
              rows={8}
              placeholder='Share memories and celebrate the life of your loved one...'
            />
          </div>
        </div>
      </div>

      <div className='flex justify-between'>
        <button
          type='button'
          onClick={() => setCurrentStep(2)}
          className='px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50'
        >
          Back
        </button>
        <button
          type='submit'
          disabled={isSubmitting}
          className='px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50'
        >
          {isSubmitting ? 'Saving...' : 'Continue to Payment'}
        </button>
      </div>
    </form>
  );
}
