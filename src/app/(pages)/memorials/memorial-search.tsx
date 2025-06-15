'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/utils/date-formatter';
import { sanitizeInput } from '@/lib/validation/memorial-schemas';
import { Search, Loader2, Heart } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
        <Loader2 className='h-8 w-8 animate-spin text-amber-500' />
        <p className='mt-4 text-muted-foreground'>Preparing search...</p>
      </div>
    );
  }

  return (
    <div className='space-y-8'>
      <Card className='border-none shadow-lg bg-white'>
        <CardHeader className='pb-4'>
          <CardTitle className='flex items-center gap-2'>
            <Search className='h-5 w-5 text-amber-500' />
            Search Memorials
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className='space-y-6'>
            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
              <div className='space-y-2'>
                <Label htmlFor='firstName'>First Name</Label>
                <Input
                  id='firstName'
                  type='text'
                  value={firstName}
                  onChange={(e) => {
                    const value = e.target.value;
                    // Basic client-side sanitization as user types
                    const sanitized = value
                      .replace(/[<>]/g, '')
                      .substring(0, 50);
                    setFirstName(sanitized);
                  }}
                  placeholder='Enter first name'
                  maxLength={50}
                  className='focus-visible:ring-amber-500'
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='lastName'>Last Name</Label>
                <Input
                  id='lastName'
                  type='text'
                  value={lastName}
                  onChange={(e) => {
                    const value = e.target.value;
                    // Basic client-side sanitization as user types
                    const sanitized = value
                      .replace(/[<>]/g, '')
                      .substring(0, 50);
                    setLastName(sanitized);
                  }}
                  placeholder='Enter last name'
                  maxLength={50}
                  className='focus-visible:ring-amber-500'
                />
              </div>
            </div>

            {error && (
              <div className='p-4 rounded-md bg-red-50 border border-red-200'>
                <p className='text-sm text-red-600'>{error}</p>
              </div>
            )}

            <Button
              type='submit'
              disabled={isSearching}
              size='lg'
              className='w-full md:w-auto bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
            >
              {isSearching ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Searching...
                </>
              ) : (
                <>
                  <Search className='mr-2 h-4 w-4' />
                  Search Memorials
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {searched && (
        <Card className='border-none shadow-lg bg-white'>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <Heart className='h-5 w-5 text-amber-500' />
              Search Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            {results.length === 0 ? (
              <div className='text-center py-12'>
                <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100'>
                  <Search className='h-6 w-6 text-amber-600' />
                </div>
                <h3 className='mt-4 text-lg font-medium text-gray-900'>
                  No memorials found
                </h3>
                <p className='mt-2 text-muted-foreground'>
                  No memorials found matching your search criteria.
                </p>
                <p className='text-sm text-muted-foreground mt-1'>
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
                    <Card className='border border-gray-200 transition-all hover:shadow-md hover:border-amber-200 group-hover:scale-[1.02]'>
                      <CardContent className='p-0'>
                        <div className='aspect-[3/2] relative bg-gradient-to-br from-amber-100 to-orange-100 rounded-t-lg overflow-hidden'>
                          {memorial.memorialPhotoKey ? (
                            <>
                              <Image
                                src={`/api/media/${memorial.memorialPhotoKey}`}
                                alt={`${memorial.firstName} ${memorial.lastName}`}
                                fill
                                className='object-cover transition-transform group-hover:scale-105'
                                sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
                              />
                              <div className='absolute inset-0 bg-gradient-to-t from-black/20 to-transparent' />
                            </>
                          ) : (
                            <div className='w-full h-full flex items-center justify-center'>
                              <Heart className='h-8 w-8 text-amber-400' />
                            </div>
                          )}
                        </div>
                        <div className='p-4'>
                          <h3 className='font-semibold text-gray-900 group-hover:text-amber-600 transition-colors'>
                            {memorial.firstName} {memorial.lastName}
                          </h3>
                          {(memorial.dateOfBirth || memorial.dateOfDeath) && (
                            <p className='text-sm text-muted-foreground mt-1'>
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
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
