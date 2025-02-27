'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface CreateMemorialFormProps {
  userId: string;
}

export default function CreateMemorialForm({
  userId,
}: CreateMemorialFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const nameOfLovedOne = formData.get('nameOfLovedOne') as string;

    const memorialData = {
      name: nameOfLovedOne,
      dateOfBirth: formData.get('birthDate'),
      dateOfDeath: formData.get('deathDate'),
      shortBio: formData.get('shortBio'),
      ownerUserId: userId,
      slug: nameOfLovedOne.toLowerCase().replace(/\s+/g, '-'),
      status: 'active' as const,
      visibility: 'private' as const,
      memorialType: 'virtual',
    };

    try {
      const response = await fetch('/api/memorial/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(memorialData),
      });

      if (!response.ok) throw new Error('Failed to create memorial');

      const { memorialId } = await response.json();
      router.push(`/onboarding/payment?memorialId=${memorialId}`);
    } catch (error) {
      console.error('Error creating memorial:', error);
      // Add error handling UI here
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className='space-y-6'>
      <div>
        <label
          htmlFor='nameOfLovedOne'
          className='block text-sm font-medium text-gray-700'
        >
          Full Name
        </label>
        <input
          type='text'
          name='nameOfLovedOne'
          id='nameOfLovedOne'
          required
          className='mt-1 block w-full rounded-md border border-gray-300 px-3 py-2'
        />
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

      <button
        type='submit'
        disabled={isSubmitting}
        className='w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50'
      >
        {isSubmitting ? 'Creating...' : 'Continue to Payment'}
      </button>
    </form>
  );
}
