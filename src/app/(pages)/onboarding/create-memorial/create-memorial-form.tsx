'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import MemorialPhotoUpload from '@/components/memorial-photo-upload/memorial-photo-upload';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';
import Link from 'next/link';
import {
  Camera,
  User,
  Calendar as CalendarIcon,
  MapPin,
  FileText,
  ChevronRight,
  ChevronLeft,
  Check,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AutoResizeTextarea } from '@/components/ui/auto-resize-textarea';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import {
  MemorialStatus,
  MemorialVisibility,
} from '@/app/constants/memorial.constants';
import {
  createMemorialSchema,
  sanitizeInput,
  type CreateMemorialInput,
} from '@/lib/validation/memorial-schemas';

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
  const [coverPhotoUrl, setCoverPhotoUrl] = useState<string | null>(null);
  const [memorialDetails, setMemorialDetails] =
    useState<Partial<MemorialRecord> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadsInProgress, setUploadsInProgress] = useState(0);

  // Date states
  const [birthDate, setBirthDate] = useState<Date | undefined>();
  const [deathDate, setDeathDate] = useState<Date | undefined>();
  const [serviceDateTime, setServiceDateTime] = useState<Date | undefined>();
  const [serviceTime, setServiceTime] = useState<string>('');

  // Calendar visibility states
  const [showBirthCalendar, setShowBirthCalendar] = useState(false);
  const [showDeathCalendar, setShowDeathCalendar] = useState(false);
  const [showServiceCalendar, setShowServiceCalendar] = useState(false);

  // Calendar refs for click outside detection
  const birthCalendarRef = useRef<HTMLDivElement>(null);
  const deathCalendarRef = useRef<HTMLDivElement>(null);
  const serviceCalendarRef = useRef<HTMLDivElement>(null);

  const [serviceCaption, setServiceCaption] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [obituary, setObituary] = useState('');

  const steps = [
    {
      number: 1,
      title: 'Basic Information',
      icon: User,
      completed: currentStep > 1,
    },
    { number: 2, title: 'Photos', icon: Camera, completed: currentStep > 2 },
    {
      number: 3,
      title: 'Service Details',
      icon: CalendarIcon,
      completed: currentStep > 3,
    },
  ];

  // Generate default service caption when we have memorial details
  useEffect(() => {
    if (memorialDetails?.firstName) {
      setServiceCaption(
        `We invite you to join us as we come together to celebrate ${memorialDetails.firstName}'s life. Your presence would mean a great deal to us as we remember and honor the legacy of a remarkable friend.`
      );
    }
  }, [memorialDetails]);

  // Handle click outside calendar to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (birthCalendarRef.current && !birthCalendarRef.current.contains(event.target as Node)) {
        setShowBirthCalendar(false);
      }
      if (deathCalendarRef.current && !deathCalendarRef.current.contains(event.target as Node)) {
        setShowDeathCalendar(false);
      }
      if (serviceCalendarRef.current && !serviceCalendarRef.current.contains(event.target as Node)) {
        setShowServiceCalendar(false);
      }
    };

    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowBirthCalendar(false);
        setShowDeathCalendar(false);
        setShowServiceCalendar(false);
      }
    };

    if (showBirthCalendar || showDeathCalendar || showServiceCalendar) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscapeKey);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [showBirthCalendar, showDeathCalendar, showServiceCalendar]);

  // Helper function to combine service date and time
  const getServiceDateTime = (): Date | undefined => {
    if (!serviceDateTime) return undefined;
    if (!serviceTime) return serviceDateTime;

    const [hours, minutes] = serviceTime.split(':').map(Number);
    const combinedDateTime = new Date(serviceDateTime);
    combinedDateTime.setHours(hours, minutes, 0, 0);
    return combinedDateTime;
  };

  const handleFirstStepSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData(e.currentTarget);

    // Validate that we have the required dates
    if (!birthDate || !deathDate) {
      setError('Please select both birth date and date of passing.');
      setIsSubmitting(false);
      return;
    }

    // Client-side validation and sanitization
    const rawData = {
      firstName: formData.get('firstName') as string,
      middleName: (formData.get('middleName') as string) || undefined,
      lastName: formData.get('lastName') as string,
      nickname: (formData.get('nickname') as string) || undefined,
      dateOfBirth: format(birthDate, 'yyyy-MM-dd'),
      dateOfDeath: format(deathDate, 'yyyy-MM-dd'),
      shortBio: (formData.get('shortBio') as string) || undefined,
      ownerUserId: userId,
      visibility: isPublic
        ? MemorialVisibility.PUBLIC
        : MemorialVisibility.PRIVATE,
      memorialType: 'virtual' as const,
    };

    // Validate using Zod schema
    const validationResult = createMemorialSchema.safeParse(rawData);

    if (!validationResult.success) {
      const errorMessages = validationResult.error.errors
        .map((err) => `${err.message}`)
        .join(', ');
      setError(`Please fix the following errors: ${errorMessages}`);
      setIsSubmitting(false);
      return;
    }

    const validatedData = validationResult.data;

    try {
      const response = await fetch('/api/memorial/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create memorial');
      }

      const data = await response.json();
      setMemorialId(data.memorialId);
      setMemorialDetails(validatedData);
      setCurrentStep(2);
    } catch (error) {
      console.error('Error creating memorial:', error);
      setError(
        error instanceof Error
          ? error.message
          : 'There was a problem creating the memorial. Please try again.'
      );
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
      if (mainPhotoUrl || coverPhotoUrl) {
        const response = await fetch(`/api/memorial/${memorialId}/update`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            memorialPhoto: mainPhotoUrl,
            coverPhotos: coverPhotoUrl ? [coverPhotoUrl] : [],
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
      // Client-side validation and sanitization
      const combinedServiceDateTime = getServiceDateTime();
      const updateData = {
        serviceCaption: serviceCaption
          ? sanitizeInput.string(serviceCaption)
          : undefined,
        serviceDate: combinedServiceDateTime
          ? combinedServiceDateTime.toISOString()
          : undefined,
        location: locationName 
          ? sanitizeInput.string(locationName)
          : undefined,
        address: locationAddress
          ? sanitizeInput.string(locationAddress)
          : undefined,
        obituary: obituary ? sanitizeInput.textArea(obituary) : undefined,
      };

      // Filter out undefined values
      const filteredData = Object.fromEntries(
        Object.entries(updateData).filter(([_, value]) => value !== undefined)
      );

      if (Object.keys(filteredData).length === 0) {
        // Skip update if no data to update, just navigate
        router.push(`/onboarding/payment?memorialId=${memorialId}`);
        return;
      }

      // Update the memorial with service information
      const response = await fetch(`/api/memorial/${memorialId}/update`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(filteredData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.message || 'Failed to update service information'
        );
      }

      // Navigate to payment
      router.push(`/onboarding/payment?memorialId=${memorialId}`);
    } catch (error) {
      console.error('Error updating service information:', error);
      setError(
        error instanceof Error
          ? error.message
          : 'There was a problem saving the service information. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className='space-y-8'>
      {/* Step Indicator */}
      <div className='flex items-center justify-center space-x-4 sm:space-x-8 px-4'>
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isActive = currentStep === step.number;
          const isCompleted = step.completed;

          return (
            <div key={step.number} className='flex items-center'>
              <div className='flex flex-col items-center'>
                <div
                  className={`
                  flex h-12 w-12 items-center justify-center rounded-full border-2 transition-colors
                  ${
                    isActive
                      ? 'border-amber-500 bg-amber-500 text-white'
                      : isCompleted
                      ? 'border-green-500 bg-green-500 text-white'
                      : 'border-gray-300 bg-white text-gray-400'
                  }
                `}
                >
                  {isCompleted ? (
                    <Check className='h-6 w-6' />
                  ) : (
                    <Icon className='h-6 w-6' />
                  )}
                </div>
                <span
                  className={`mt-2 text-xs sm:text-sm font-medium text-center ${
                    isActive ? 'text-amber-600' : 'text-gray-500'
                  }`}
                >
                  {step.title}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div className='h-px w-8 sm:w-16 bg-gray-300 mx-2 sm:mx-4' />
              )}
            </div>
          );
        })}
      </div>

      {/* Error Display */}
      {error && (
        <div className='bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg'>
          <p className='text-sm'>{error}</p>
        </div>
      )}

      {/* Step 1: Basic memorial information */}
      {currentStep === 1 && (
        <Card className='border-amber-200'>
          <CardHeader className='px-4 sm:px-6'>
            <CardTitle className='flex items-center gap-2 text-amber-700 text-lg sm:text-xl break-words'>
              <User className='h-5 w-5 flex-shrink-0' />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className='px-4 sm:px-6'>
            <form onSubmit={handleFirstStepSubmit} className='space-y-6'>
              <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
                <div>
                  <Label htmlFor='firstName'>First Name</Label>
                  <Input
                    type='text'
                    name='firstName'
                    id='firstName'
                    required
                    className='mt-1'
                  />
                </div>
                <div>
                  <Label htmlFor='middleName'>Middle Name (Optional)</Label>
                  <Input
                    type='text'
                    name='middleName'
                    id='middleName'
                    className='mt-1'
                  />
                </div>
                <div>
                  <Label htmlFor='lastName'>Last Name</Label>
                  <Input
                    type='text'
                    name='lastName'
                    id='lastName'
                    required
                    className='mt-1'
                  />
                </div>
              </div>

              <div>
                <Label htmlFor='nickname'>Nickname (Optional)</Label>
                <Input
                  type='text'
                  name='nickname'
                  id='nickname'
                  className='mt-1'
                  placeholder='e.g., "Grandpa Joe", "Mom", "Coach"'
                />
              </div>

              <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4'>
                <div className='relative'>
                  <Label>Date of Birth</Label>
                  <Button
                    type='button'
                    variant='outline'
                    className={cn(
                      'w-full justify-start text-left font-normal mt-1 text-sm sm:text-base',
                      !birthDate && 'text-muted-foreground'
                    )}
                    onClick={() => setShowBirthCalendar(!showBirthCalendar)}
                  >
                    <CalendarIcon className='mr-2 h-4 w-4 flex-shrink-0' />
                    <span className='truncate'>
                      {birthDate
                        ? format(birthDate, 'PPP')
                        : 'Select date of birth'}
                    </span>
                  </Button>
                  {showBirthCalendar && (
                    <div className='fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 sm:absolute sm:inset-auto sm:bg-transparent sm:p-0'>
                      <div ref={birthCalendarRef} className='bg-white border border-gray-200 rounded-lg shadow-lg p-3 w-full max-w-sm sm:max-w-none sm:w-auto sm:mt-1'>
                        <div className='flex items-center justify-between mb-2'>
                          <span className='text-sm font-medium sm:hidden'>Select Date of Birth</span>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={() => setShowBirthCalendar(false)}
                            className='h-6 w-6 p-0 ml-auto'
                          >
                            <X className='h-4 w-4' />
                          </Button>
                        </div>
                        <Calendar
                          mode='single'
                          selected={birthDate}
                          onSelect={(date) => {
                            setBirthDate(date);
                            setShowBirthCalendar(false);
                          }}
                          disabled={(date) =>
                            date > new Date() || date < new Date('1900-01-01')
                          }
                          initialFocus
                          captionLayout='dropdown'
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className='relative'>
                  <Label>Date of Passing</Label>
                  <Button
                    type='button'
                    variant='outline'
                    className={cn(
                      'w-full justify-start text-left font-normal mt-1 text-sm sm:text-base',
                      !deathDate && 'text-muted-foreground'
                    )}
                    onClick={() => setShowDeathCalendar(!showDeathCalendar)}
                  >
                    <CalendarIcon className='mr-2 h-4 w-4 flex-shrink-0' />
                    <span className='truncate'>
                      {deathDate
                        ? format(deathDate, 'PPP')
                        : 'Select date of passing'}
                    </span>
                  </Button>
                  {showDeathCalendar && (
                    <div className='fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 sm:absolute sm:inset-auto sm:bg-transparent sm:p-0'>
                      <div ref={deathCalendarRef} className='bg-white border border-gray-200 rounded-lg shadow-lg p-3 w-full max-w-sm sm:max-w-none sm:w-auto sm:mt-1'>
                        <div className='flex items-center justify-between mb-2'>
                          <span className='text-sm font-medium sm:hidden'>Select Date of Passing</span>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={() => setShowDeathCalendar(false)}
                            className='h-6 w-6 p-0 ml-auto'
                          >
                            <X className='h-4 w-4' />
                          </Button>
                        </div>
                        <Calendar
                          mode='single'
                          selected={deathDate}
                          onSelect={(date) => {
                            setDeathDate(date);
                            setShowDeathCalendar(false);
                          }}
                          disabled={(date) =>
                            date > new Date() || date < new Date('1900-01-01')
                          }
                          initialFocus
                          captionLayout='dropdown'
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor='shortBio'>Brief Biography</Label>
                <AutoResizeTextarea
                  name='shortBio'
                  id='shortBio'
                  minHeight={100}
                  maxHeight={300}
                  className='mt-1 focus:ring-2 focus:ring-amber-500'
                  maxLength={15000}
                  placeholder='Share a brief description of your loved one...'
                />
              </div>

              <div className='pt-4 border-t border-gray-200'>
                <div className='flex items-start space-x-3'>
                  <input
                    type='checkbox'
                    id='isPublic'
                    name='isPublic'
                    checked={isPublic}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setIsPublic(e.target.checked)
                    }
                    className='h-4 w-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500 mt-1'
                  />
                  <div className='space-y-1'>
                    <Label htmlFor='isPublic' className='text-sm font-medium'>
                      Make this memorial public
                    </Label>
                    <p className='text-xs text-muted-foreground'>
                      Public memorials will be visible to anyone who visits the
                      site and can be found in search results. By making this
                      memorial public, you agree to our{' '}
                      <Link
                        href='/terms-of-service'
                        className='text-amber-600 hover:text-amber-700 underline'
                        target='_blank'
                      >
                        Terms of Service
                      </Link>
                      .
                    </p>
                  </div>
                </div>
              </div>

              <div className='flex flex-col sm:flex-row gap-3 sm:gap-0 sm:justify-end'>
                <Button
                  type='submit'
                  disabled={isSubmitting}
                  className='w-full sm:w-auto bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
                  size='lg'
                >
                  {isSubmitting ? 'Creating...' : 'Continue to Photos'}
                  <ChevronRight className='ml-2 h-4 w-4' />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Main and cover photos */}
      {currentStep === 2 && (
        <Card className='border-amber-200'>
          <CardHeader className='px-4 sm:px-6'>
            <CardTitle className='flex items-center gap-2 text-amber-700 text-lg sm:text-xl break-words'>
              <Camera className='h-5 w-5 flex-shrink-0' />
              Add Photos
            </CardTitle>
            <p className='text-sm text-muted-foreground'>
              Add a main photo and a cover photo for your memorial.
            </p>
          </CardHeader>
          <CardContent className='px-4 sm:px-6'>
            <form
              onSubmit={handleSecondStepSubmit}
              className='space-y-8'
              noValidate
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
            >
              <div className='grid grid-cols-1 md:grid-cols-2 gap-8'>
                {/* Main Photo */}
                <div>
                  <Label className='text-base font-medium mb-4 block'>
                    Main Photo
                  </Label>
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
                </div>

                {/* Cover Photo */}
                <div>
                  <Label className='text-base font-medium mb-4 block'>
                    Cover Photo
                  </Label>
                  <MemorialPhotoUpload
                    memorialId={memorialId!}
                    isMainPhoto={false}
                    coverIndex={0}
                    onUploadComplete={(url) => {
                      setCoverPhotoUrl(url);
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
                  <p className='mt-2 text-xs text-muted-foreground'>
                    This photo will be used as a background image for your
                    memorial.
                  </p>
                </div>
              </div>

              <div className='flex flex-col sm:flex-row gap-3 sm:gap-0 sm:justify-between pt-6'>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => setCurrentStep(1)}
                  className='border-amber-200 text-amber-700 hover:bg-amber-50 w-full sm:w-auto order-2 sm:order-1'
                  size='lg'
                >
                  <ChevronLeft className='mr-2 h-4 w-4' />
                  Back
                </Button>
                <Button
                  type='submit'
                  disabled={isSubmitting || uploadsInProgress > 0}
                  className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 w-full sm:w-auto order-1 sm:order-2'
                  size='lg'
                >
                  <span className='truncate'>
                    {isSubmitting
                      ? 'Saving...'
                      : uploadsInProgress > 0
                      ? `Uploading (${uploadsInProgress} in progress)...`
                      : 'Continue to Service Information'}
                  </span>
                  <ChevronRight className='ml-2 h-4 w-4 flex-shrink-0' />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Service Information */}
      {currentStep === 3 && (
        <Card className='border-amber-200'>
          <CardHeader className='px-4 sm:px-6'>
            <CardTitle className='flex items-center gap-2 text-amber-700 text-lg sm:text-xl break-words'>
              <CalendarIcon className='h-5 w-5 flex-shrink-0' />
              Service Information
            </CardTitle>
            <p className='text-sm text-muted-foreground'>
              All fields are optional. You can add this information later if
              needed.
            </p>
          </CardHeader>
          <CardContent className='px-4 sm:px-6'>
            <form onSubmit={handleServiceInfoSubmit} className='space-y-6'>
              <div>
                <Label
                  htmlFor='serviceCaption'
                  className='flex items-center gap-2'
                >
                  <FileText className='h-4 w-4' />
                  Service Caption
                </Label>
                <AutoResizeTextarea
                  id='serviceCaption'
                  value={serviceCaption}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setServiceCaption(e.target.value)
                  }
                  className='mt-1 focus:ring-2 focus:ring-amber-500'
                  minHeight={100}
                  maxHeight={300}
                  maxLength={15000}
                  placeholder='Write a message about the memorial service...'
                />
              </div>

              <div>
                <Label className='flex items-center gap-2'>
                  <CalendarIcon className='h-4 w-4' />
                  Service Date & Time
                </Label>
                <div className='grid grid-cols-1 md:grid-cols-2 gap-3 mt-1'>
                  <div className='relative'>
                    <Button
                      type='button'
                      variant='outline'
                      className={cn(
                        'w-full justify-start text-left font-normal text-sm sm:text-base',
                        !serviceDateTime && 'text-muted-foreground'
                      )}
                      onClick={() =>
                        setShowServiceCalendar(!showServiceCalendar)
                      }
                    >
                      <CalendarIcon className='mr-2 h-4 w-4 flex-shrink-0' />
                      <span className='truncate'>
                        {serviceDateTime
                          ? format(serviceDateTime, 'PPP')
                          : 'Select date'}
                      </span>
                    </Button>
                    {showServiceCalendar && (
                      <div className='fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 sm:absolute sm:inset-auto sm:bg-transparent sm:p-0'>
                        <div ref={serviceCalendarRef} className='bg-white border border-gray-200 rounded-lg shadow-lg p-3 w-full max-w-sm sm:max-w-none sm:w-auto sm:mt-1'>
                          <div className='flex items-center justify-between mb-2'>
                            <span className='text-sm font-medium sm:hidden'>Select Service Date</span>
                            <Button
                              variant='ghost'
                              size='sm'
                              onClick={() => setShowServiceCalendar(false)}
                              className='h-6 w-6 p-0 ml-auto'
                            >
                              <X className='h-4 w-4' />
                            </Button>
                          </div>
                          <Calendar
                            mode='single'
                            selected={serviceDateTime}
                            onSelect={(date) => {
                              setServiceDateTime(date);
                              setShowServiceCalendar(false);
                            }}
                            disabled={(date) => date < new Date('1900-01-01')}
                            initialFocus
                            captionLayout='dropdown'
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <Input
                    type='time'
                    value={serviceTime}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setServiceTime(e.target.value)
                    }
                    placeholder='Select time'
                    className='w-full cursor-pointer hover:bg-gray-50 focus:bg-white transition-colors px-3 py-2 text-left'
                  />
                </div>
                {(serviceDateTime || serviceTime) && (
                  <p className='text-xs text-muted-foreground mt-2'>
                    {serviceDateTime && serviceTime
                      ? `Service scheduled for ${format(
                          getServiceDateTime()!,
                          "PPP 'at' p"
                        )}`
                      : serviceDateTime
                      ? `Date: ${format(serviceDateTime, 'PPP')}`
                      : serviceTime
                      ? `Time: ${serviceTime}`
                      : ''}
                  </p>
                )}
              </div>

              <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                <div>
                  <Label
                    htmlFor='locationName'
                    className='flex items-center gap-2'
                  >
                    <MapPin className='h-4 w-4' />
                    Location Name
                  </Label>
                  <Input
                    type='text'
                    id='locationName'
                    value={locationName}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setLocationName(e.target.value)
                    }
                    placeholder="e.g., St. Mary's Church"
                    className='mt-1'
                  />
                </div>

                <div>
                  <Label
                    htmlFor='locationAddress'
                    className='flex items-center gap-2'
                  >
                    <MapPin className='h-4 w-4' />
                    Location Address
                  </Label>
                  <Input
                    type='text'
                    id='locationAddress'
                    value={locationAddress}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setLocationAddress(e.target.value)
                    }
                    placeholder='e.g., 123 Main St, Anytown, CA 12345'
                    className='mt-1'
                  />
                </div>
              </div>

              <div>
                <Label htmlFor='obituary' className='flex items-center gap-2'>
                  <FileText className='h-4 w-4' />
                  Obituary
                </Label>
                <AutoResizeTextarea
                  id='obituary'
                  value={obituary}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setObituary(e.target.value)
                  }
                  className='mt-1 focus:ring-2 focus:ring-amber-500'
                  minHeight={200}
                  maxHeight={500}
                  maxLength={15000}
                  placeholder='Celebrate the life of your loved one...'
                />
              </div>

              <div className='flex flex-col sm:flex-row gap-3 sm:gap-0 sm:justify-between pt-6'>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => setCurrentStep(2)}
                  className='border-amber-200 text-amber-700 hover:bg-amber-50 w-full sm:w-auto order-2 sm:order-1'
                  size='lg'
                >
                  <ChevronLeft className='mr-2 h-4 w-4' />
                  Back
                </Button>
                <Button
                  type='submit'
                  disabled={isSubmitting}
                  className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 w-full sm:w-auto order-1 sm:order-2'
                  size='lg'
                >
                  {isSubmitting ? 'Saving...' : 'Continue to Payment'}
                  <ChevronRight className='ml-2 h-4 w-4' />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
