'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/utils/date-formatter';
import { ClipLoader, PulseLoader } from 'react-spinners';
import { sanitizeInput } from '@/lib/validation/memorial-schemas';

type Memorial = {
  memorialId: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: string;
  dateOfDeath?: string;
  memorialPhoto?: string;
  visibility: string;
  memorialPhotoKey?: string;
};

export default function MemorialSearch() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [results, setResults] = useState<Memorial[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Fix hydration issues by only rendering after client-side mount
  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();

    // Client-side input sanitization
    const sanitizedFirstName = firstName
      ? sanitizeInput.string(firstName.trim())
      : '';
    const sanitizedLastName = lastName
      ? sanitizeInput.string(lastName.trim())
      : '';

    // Client-side validation
    if (!sanitizedFirstName && !sanitizedLastName) {
      setError('Please enter at least a first or last name to search');
      return;
    }

    // Validate input length
    if (sanitizedFirstName.length > 50) {
      setError('First name must be 50 characters or less');
      return;
    }

    if (sanitizedLastName.length > 50) {
      setError('Last name must be 50 characters or less');
      return;
    }

    // Validate characters (basic client-side check)
    const nameRegex = /^[a-zA-Z\s\-'\.]*$/;
    if (sanitizedFirstName && !nameRegex.test(sanitizedFirstName)) {
      setError(
        'First name contains invalid characters. Only letters, spaces, hyphens, apostrophes, and periods are allowed.'
      );
      return;
    }

    if (sanitizedLastName && !nameRegex.test(sanitizedLastName)) {
      setError(
        'Last name contains invalid characters. Only letters, spaces, hyphens, apostrophes, and periods are allowed.'
      );
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      // Use URLSearchParams for proper encoding with sanitized inputs
      const params = new URLSearchParams();
      if (sanitizedFirstName) params.append('firstName', sanitizedFirstName);
      if (sanitizedLastName) params.append('lastName', sanitizedLastName);

      const response = await fetch(
        `/api/memorials/search?${params.toString()}`
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.message || errorData.error || 'Failed to search memorials'
        );
      }

      const data = await response.json();
      setResults(data.memorials || []);
      setSearched(true);
    } catch (err) {
      console.error('Search error:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'An error occurred while searching. Please try again.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  // Don't render until client-side hydration is complete
  if (!mounted) {
    return (
      <div className='min-h-[200px] flex flex-col items-center justify-center'>
        <ClipLoader
          color={'#3B82F6'} // Blue color matching your theme
          loading={true}
          size={50}
          aria-label='Loading Spinner'
        />
        <p className='mt-4 text-gray-500'>Preparing search...</p>
      </div>
    );
  }

  return (
    <div>
      <div className='bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-8'>
        <form onSubmit={handleSearch} className='space-y-4'>
          <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
            <div>
              <label
                htmlFor='firstName'
                className='block text-sm font-medium text-gray-700 mb-1'
              >
                First Name
              </label>
              <input
                type='text'
                id='firstName'
                value={firstName}
                onChange={(e) => {
                  const value = e.target.value;
                  // Basic client-side sanitization as user types
                  const sanitized = value.replace(/[<>]/g, '').substring(0, 50);
                  setFirstName(sanitized);
                }}
                className='w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500'
                placeholder='Enter first name'
                maxLength={50}
              />
            </div>
            <div>
              <label
                htmlFor='lastName'
                className='block text-sm font-medium text-gray-700 mb-1'
              >
                Last Name
              </label>
              <input
                type='text'
                id='lastName'
                value={lastName}
                onChange={(e) => {
                  const value = e.target.value;
                  // Basic client-side sanitization as user types
                  const sanitized = value.replace(/[<>]/g, '').substring(0, 50);
                  setLastName(sanitized);
                }}
                className='w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500'
                placeholder='Enter last name'
                maxLength={50}
              />
            </div>
          </div>

          {error && <div className='text-red-600 text-sm'>{error}</div>}

          <div>
            <button
              type='submit'
              disabled={isSearching}
              className='w-full md:w-auto px-6 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50'
            >
              {isSearching ? (
                <span className='flex items-center'>
                  <PulseLoader color={'#ffffff'} loading={true} size={8} />
                  <span className='ml-2'>Searching...</span>
                </span>
              ) : (
                'Search Memorials'
              )}
            </button>
          </div>
        </form>
      </div>

      {searched && (
        <div className='bg-white p-6 rounded-lg shadow-sm border border-gray-200'>
          <h2 className='text-xl font-semibold mb-4'>Search Results</h2>

          {results.length === 0 ? (
            <div className='text-center py-8'>
              <p className='text-gray-500'>
                No memorials found matching your search criteria.
              </p>
              <p className='text-sm text-gray-400 mt-2'>
                Try using different search terms or check the spelling.
              </p>
            </div>
          ) : (
            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
              {results.map((memorial) => (
                <Link
                  key={memorial.memorialId}
                  href={`/memorial/${memorial.memorialId}`}
                  className='block group'
                >
                  <div className='bg-gray-50 border border-gray-200 rounded-lg overflow-hidden transition-shadow hover:shadow-md'>
                    <div className='aspect-[3/2] relative bg-gray-200'>
                      {memorial.memorialPhotoKey ? (
                        <Image
                          src={`/api/media/${memorial.memorialPhotoKey}`}
                          alt={`${memorial.firstName} ${memorial.lastName}`}
                          fill
                          className='object-cover'
                          sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
                        />
                      ) : (
                        <div className='w-full h-full flex items-center justify-center'>
                          <span className='text-gray-400'>No Photo</span>
                        </div>
                      )}
                    </div>
                    <div className='p-4'>
                      <h3 className='font-medium text-gray-900 group-hover:text-blue-600 transition-colors'>
                        {memorial.firstName} {memorial.lastName}
                      </h3>
                      {(memorial.dateOfBirth || memorial.dateOfDeath) && (
                        <p className='text-sm text-gray-500 mt-1'>
                          {memorial.dateOfBirth &&
                            formatDate(memorial.dateOfBirth)}
                          {memorial.dateOfBirth &&
                            memorial.dateOfDeath &&
                            ' - '}
                          {memorial.dateOfDeath &&
                            formatDate(memorial.dateOfDeath)}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
