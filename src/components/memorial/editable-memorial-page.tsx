'use client';

import { useState } from 'react';
import { MemorialRecord } from '@/lib/dynamo/types/memorial.record';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { EditableSection, EditableField } from './editable-section';
import { EditablePhotoSection } from './editable-photo-section';
import { formatDate, formatDateTime } from '@/lib/utils/date-formatter';
import { getCloudFrontUrl } from '@/lib/cloudfront-utils';
import Link from 'next/link';
import Image from 'next/image';

interface EditableMemorialPageProps {
  memorial: MemorialRecord;
  recentMedia: MediaRecord[];
  isOwner: boolean;
}

type EditableSection =
  | 'about'
  | 'memorial-details'
  | 'service-info'
  | 'obituary';

interface TempData {
  shortBio: string;
  firstName: string;
  middleName: string;
  lastName: string;
  nickname: string;
  dateOfBirth: string;
  dateOfDeath: string;
  memorialType: string;
  serviceDate: string;
  location: string;
  address: string;
  serviceUrl: string;
  serviceCaption: string;
  obituary: string;
}

export function EditableMemorialPage({
  memorial,
  recentMedia,
  isOwner,
}: EditableMemorialPageProps) {
  const [editingSections, setEditingSections] = useState<Set<EditableSection>>(
    new Set()
  );
  const [tempData, setTempData] = useState<Partial<TempData>>({});

  const startEditing = (section: EditableSection) => {
    // Initialize temp data with current values
    const initialData: Partial<TempData> = {};

    switch (section) {
      case 'about':
        initialData.shortBio = memorial.shortBio || '';
        break;
      case 'memorial-details':
        initialData.firstName = memorial.firstName || '';
        initialData.middleName = memorial.middleName || '';
        initialData.lastName = memorial.lastName || '';
        initialData.nickname = memorial.nickname || '';
        initialData.dateOfBirth = memorial.dateOfBirth || '';
        initialData.dateOfDeath = memorial.dateOfDeath || '';
        initialData.memorialType = memorial.memorialType || 'virtual';
        break;
      case 'service-info':
        initialData.serviceDate = formatDateTimeForInput(memorial.serviceDate);
        initialData.location = memorial.location || '';
        initialData.address = memorial.address || '';
        initialData.serviceUrl = memorial.serviceUrl || '';
        initialData.serviceCaption = memorial.serviceCaption || '';
        break;
      case 'obituary':
        initialData.obituary = memorial.obituary || '';
        break;
    }

    setTempData((prev) => ({ ...prev, ...initialData }));
    setEditingSections((prev) => new Set([...prev, section]));
  };

  const cancelEditing = (section: EditableSection) => {
    setEditingSections((prev) => {
      const newSet = new Set(prev);
      newSet.delete(section);
      return newSet;
    });
    // Clear temp data for this section
    setTempData((prev) => {
      const newData = { ...prev };
      switch (section) {
        case 'about':
          delete newData.shortBio;
          break;
        case 'memorial-details':
          delete newData.firstName;
          delete newData.middleName;
          delete newData.lastName;
          delete newData.nickname;
          delete newData.dateOfBirth;
          delete newData.dateOfDeath;
          delete newData.memorialType;
          break;
        case 'service-info':
          delete newData.serviceDate;
          delete newData.location;
          delete newData.address;
          delete newData.serviceUrl;
          delete newData.serviceCaption;
          break;
        case 'obituary':
          delete newData.obituary;
          break;
      }
      return newData;
    });
  };

  const saveSection = async (section: EditableSection) => {
    try {
      let updateData: Partial<MemorialRecord> = {};

      switch (section) {
        case 'about':
          updateData.shortBio = tempData.shortBio;
          break;
        case 'memorial-details':
          updateData.firstName = tempData.firstName;
          updateData.middleName = tempData.middleName;
          updateData.lastName = tempData.lastName;
          updateData.nickname = tempData.nickname;
          updateData.dateOfBirth = tempData.dateOfBirth;
          updateData.dateOfDeath = tempData.dateOfDeath;
          updateData.memorialType = tempData.memorialType;
          break;
        case 'service-info':
          updateData.serviceDate = tempData.serviceDate;
          updateData.location = tempData.location;
          updateData.address = tempData.address;
          updateData.serviceUrl = tempData.serviceUrl;
          updateData.serviceCaption = tempData.serviceCaption;
          break;
        case 'obituary':
          updateData.obituary = tempData.obituary;
          break;
      }

      // Filter out empty strings before sending to API
      const filteredUpdateData = filterEmptyValues(updateData);

      const response = await fetch(
        `/api/memorial/${memorial.memorialId}/update`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(filteredUpdateData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update memorial');
      }

      // Update local state to reflect changes
      Object.assign(memorial, filteredUpdateData);

      // Exit edit mode
      setEditingSections((prev) => {
        const newSet = new Set(prev);
        newSet.delete(section);
        return newSet;
      });

      console.log('Memorial updated successfully:', section);
    } catch (error) {
      console.error('Error updating memorial:', error);
    }
  };

  const updateTempData = <K extends keyof TempData>(
    key: K,
    value: TempData[K]
  ) => {
    setTempData((prev) => ({ ...prev, [key]: value }));
  };

  // Helper function to filter out empty strings and undefined values
  const filterEmptyValues = (obj: Record<string, any>): Record<string, any> => {
    const filtered: Record<string, any> = {};

    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined && value !== null && value !== '') {
        filtered[key] = value;
      }
    }

    return filtered;
  };

  // Helper function to format ISO datetime for datetime-local input
  const formatDateTimeForInput = (isoString?: string): string => {
    if (!isoString) return '';

    try {
      const date = new Date(isoString);
      // Format as YYYY-MM-DDTHH:MM for datetime-local input
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');

      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch {
      return '';
    }
  };

  // Helper function to generate Google Maps URL
  const getGoogleMapsUrl = (address: string): string => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      address
    )}`;
  };

  // Helper function to format full name with nickname
  const formatFullNameWithNickname = (memorial: MemorialRecord): string => {
    const fullName = [
      memorial.firstName,
      memorial.nickname ? `"${memorial.nickname}"` : null,
      memorial.middleName,
      memorial.lastName,
    ]
      .filter(Boolean)
      .join(' ');

    return fullName;
  };

  // Handle photo updates
  const handlePhotoUpdate = async (
    photoType: 'cover' | 'profile',
    newUrl: string
  ) => {
    try {
      let updateData: Partial<MemorialRecord> = {};

      if (photoType === 'cover') {
        updateData.coverPhotos = [newUrl];
      } else {
        updateData.memorialPhoto = newUrl;
      }

      const response = await fetch(
        `/api/memorial/${memorial.memorialId}/update`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updateData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update photo');
      }

      // Update local state to reflect changes
      Object.assign(memorial, updateData);

      console.log(`${photoType} photo updated successfully`);
    } catch (error) {
      console.error(`Error updating ${photoType} photo:`, error);
    }
  };

  // Generate CloudFront URLs for photos
  const coverPhotoUrl = memorial.coverPhotoKeys?.[0] 
    ? getCloudFrontUrl(memorial.coverPhotoKeys[0]) 
    : memorial.coverPhotos?.[0]; // Fallback to stored URL
  
  const profilePhotoUrl = memorial.memorialPhotoKey
    ? getCloudFrontUrl(memorial.memorialPhotoKey)
    : memorial.memorialPhoto; // Fallback to stored URL

  return (
    <>
      {/* Memorial Photos Section - Only for owners */}
      {isOwner && (
        <div className='mb-8'>
          <EditablePhotoSection
            memorialId={memorial.memorialId}
            coverPhotoUrl={coverPhotoUrl}
            profilePhotoUrl={profilePhotoUrl}
            isOwner={isOwner}
            onPhotoUpdate={handlePhotoUpdate}
          />
        </div>
      )}

      {/* Memorial Content */}
      <div className='grid grid-cols-1 md:grid-cols-3 gap-8'>
        {/* Left Column - Bio and Media */}
        <div className='md:col-span-2'>
          {/* About Section - Order 1 on mobile */}
          <EditableSection
            title='About'
            isOwner={isOwner}
            isEditing={editingSections.has('about')}
            onStartEdit={() => startEditing('about')}
            onSave={() => saveSection('about')}
            onCancel={() => cancelEditing('about')}
            className='mb-6 order-1'
            editForm={
              <EditableField
                label='About'
                value={tempData.shortBio || ''}
                onChange={(value) => updateTempData('shortBio', value)}
                type='textarea'
                placeholder={`Share something special about ${memorial.firstName}...`}
                maxLength={15000}
              />
            }
          >
            <p className='text-gray-700 leading-relaxed'>
              {memorial.shortBio ||
                `Learn more about ${memorial.firstName} ${memorial.lastName}...`}
            </p>
          </EditableSection>

          {/* Memorial Details - Mobile version, only for owners - Order 1.5 on mobile */}
          {isOwner && (
            <div className='md:hidden mb-6 order-1'>
              <EditableSection
                title='Memorial Details'
                isOwner={isOwner}
                isEditing={editingSections.has('memorial-details')}
                onStartEdit={() => startEditing('memorial-details')}
                onSave={() => saveSection('memorial-details')}
                onCancel={() => cancelEditing('memorial-details')}
                editForm={
                  <div className='space-y-4'>
                    <EditableField
                      label='First Name'
                      value={tempData.firstName || ''}
                      onChange={(value) => updateTempData('firstName', value)}
                      maxLength={50}
                    />
                    <EditableField
                      label='Middle Name'
                      value={tempData.middleName || ''}
                      onChange={(value) => updateTempData('middleName', value)}
                      maxLength={50}
                    />
                    <EditableField
                      label='Last Name'
                      value={tempData.lastName || ''}
                      onChange={(value) => updateTempData('lastName', value)}
                      maxLength={50}
                    />
                    <EditableField
                      label='Nickname'
                      value={tempData.nickname || ''}
                      onChange={(value) => updateTempData('nickname', value)}
                      maxLength={50}
                      placeholder='e.g., "Grandpa Joe", "Mom", "Coach"'
                    />
                    <EditableField
                      label='Date of Birth'
                      value={tempData.dateOfBirth || ''}
                      onChange={(value) => updateTempData('dateOfBirth', value)}
                      type='date'
                    />
                    <EditableField
                      label='Date of Death'
                      value={tempData.dateOfDeath || ''}
                      onChange={(value) => updateTempData('dateOfDeath', value)}
                      type='date'
                    />
                  </div>
                }
              >
                <div className='space-y-4'>
                  <div>
                    <h3 className='text-sm font-medium text-gray-500'>
                      Full Name
                    </h3>
                    <p>{formatFullNameWithNickname(memorial)}</p>
                  </div>

                  <div>
                    <h3 className='text-sm font-medium text-gray-500'>
                      Date of Birth
                    </h3>
                    <p>
                      {memorial.dateOfBirth
                        ? formatDate(memorial.dateOfBirth)
                        : 'Not specified'}
                    </p>
                  </div>

                  <div>
                    <h3 className='text-sm font-medium text-gray-500'>
                      Date of Death
                    </h3>
                    <p>
                      {memorial.dateOfDeath
                        ? formatDate(memorial.dateOfDeath)
                        : 'Not specified'}
                    </p>
                  </div>

                  {memorial.memorialType && (
                    <div>
                      <h3 className='text-sm font-medium text-gray-500'>
                        Type
                      </h3>
                      <p className='capitalize'>{memorial.memorialType}</p>
                    </div>
                  )}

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
                </div>
              </EditableSection>
            </div>
          )}

          {/* Recent Media */}
          {/* {recentMedia.length > 0 && (
            <div className='bg-white rounded-lg shadow-sm p-6 mb-6 border border-gray-100'>
              <div className='flex justify-between items-center mb-4'>
                <h2 className='text-xl font-semibold'>Recent Memories</h2>
                <Link
                  href={`/memorial/${memorial.memorialId}/memories`}
                  className='text-blue-600 hover:text-blue-800 text-sm'
                >
                  View All
                </Link>
              </div>
              <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                {recentMedia.map((item) => (
                  <div
                    key={item.uuid}
                    className='aspect-square relative rounded overflow-hidden border border-gray-200'
                  >
                    {item.mediaType === 'image' ? (
                      <Image
                        src={
                          `/api/media/${item.s3Key}` || '/placeholder-image.jpg'
                        }
                        alt={item.caption || 'Memory image'}
                        fill
                        className='object-cover'
                        sizes='(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 256px'
                      />
                    ) : (
                      <div className='bg-gray-200 h-full flex items-center justify-center'>
                        <span className='text-gray-500'>Video</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )} */}

          {/* Service Information - Order 2 on mobile, show on mobile */}
          <div className='md:hidden mb-6 order-2'>
            <EditableSection
              title='Service Information'
              isOwner={isOwner}
              isEditing={editingSections.has('service-info')}
              onStartEdit={() => startEditing('service-info')}
              onSave={() => saveSection('service-info')}
              onCancel={() => cancelEditing('service-info')}
              editForm={
                <div className='space-y-4'>
                  <EditableField
                    label='Service Caption'
                    value={tempData.serviceCaption || ''}
                    onChange={(value) =>
                      updateTempData('serviceCaption', value)
                    }
                    type='textarea'
                    placeholder='Memorial service details...'
                    maxLength={15000}
                  />
                  <EditableField
                    label='Service Date & Time'
                    value={tempData.serviceDate || ''}
                    onChange={(value) => updateTempData('serviceDate', value)}
                    type='datetime-local'
                  />
                  <EditableField
                    label='Location'
                    value={tempData.location || ''}
                    onChange={(value) => updateTempData('location', value)}
                    maxLength={500}
                  />
                  <EditableField
                    label='Address'
                    value={tempData.address || ''}
                    onChange={(value) => updateTempData('address', value)}
                    maxLength={500}
                    placeholder='Street address for Google Maps link...'
                  />
                  <EditableField
                    label='Service URL'
                    value={tempData.serviceUrl || ''}
                    onChange={(value) => updateTempData('serviceUrl', value)}
                    type='url'
                    placeholder='https://...'
                  />
                </div>
              }
            >
              {memorial.serviceCaption ||
              memorial.serviceDate ||
              memorial.location ||
              memorial.address ||
              memorial.serviceUrl ? (
                <div className='space-y-4'>
                  {memorial.serviceCaption && (
                    <div>
                      <p className='italic text-gray-700'>
                        {memorial.serviceCaption}
                      </p>
                    </div>
                  )}

                  {memorial.serviceDate && (
                    <div>
                      <h3 className='text-sm font-medium text-gray-500'>
                        Date & Time
                      </h3>
                      <p>{formatDateTime(memorial.serviceDate)}</p>
                    </div>
                  )}

                  {memorial.location && (
                    <div>
                      <h3 className='text-sm font-medium text-gray-500'>
                        Location
                      </h3>
                      {memorial.address ? (
                        <a
                          href={getGoogleMapsUrl(memorial.address)}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-blue-600 hover:underline hover:text-blue-800'
                        >
                          {memorial.location}
                        </a>
                      ) : (
                        <p>{memorial.location}</p>
                      )}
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
                </div>
              ) : isOwner ? (
                <p className='text-gray-500 italic'>
                  Click to add service information...
                </p>
              ) : null}
            </EditableSection>
          </div>

          {/* Obituary Section - Order 3 on mobile */}
          <EditableSection
            title='Obituary'
            isOwner={isOwner}
            isEditing={editingSections.has('obituary')}
            onStartEdit={() => startEditing('obituary')}
            onSave={() => saveSection('obituary')}
            onCancel={() => cancelEditing('obituary')}
            className='order-3'
            editForm={
              <EditableField
                label='Obituary'
                value={tempData.obituary || ''}
                onChange={(value) => updateTempData('obituary', value)}
                type='textarea'
                placeholder='Share the story of their life...'
                maxLength={15000}
              />
            }
          >
            {memorial.obituary ? (
              <div className='prose max-w-none whitespace-pre-wrap text-gray-700 leading-relaxed'>
                {memorial.obituary}
              </div>
            ) : isOwner ? (
              <p className='text-gray-500 italic'>
                Click to add an obituary...
              </p>
            ) : null}
          </EditableSection>
        </div>

        {/* Right Column - Details and Service Info (Desktop only for Memorial Details) */}
        <div className='hidden md:block'>
          {/* Memorial Details - Only show for owners */}
          {isOwner && (
            <EditableSection
              title='Memorial Details'
              isOwner={isOwner}
              isEditing={editingSections.has('memorial-details')}
              onStartEdit={() => startEditing('memorial-details')}
              onSave={() => saveSection('memorial-details')}
              onCancel={() => cancelEditing('memorial-details')}
              className='mb-6'
              editForm={
                <div className='space-y-4'>
                  <EditableField
                    label='First Name'
                    value={tempData.firstName || ''}
                    onChange={(value) => updateTempData('firstName', value)}
                    maxLength={50}
                  />
                  <EditableField
                    label='Middle Name'
                    value={tempData.middleName || ''}
                    onChange={(value) => updateTempData('middleName', value)}
                    maxLength={50}
                  />
                  <EditableField
                    label='Last Name'
                    value={tempData.lastName || ''}
                    onChange={(value) => updateTempData('lastName', value)}
                    maxLength={50}
                  />
                  <EditableField
                    label='Nickname'
                    value={tempData.nickname || ''}
                    onChange={(value) => updateTempData('nickname', value)}
                    maxLength={50}
                    placeholder='e.g., "Grandpa Joe", "Mom", "Coach"'
                  />
                  <EditableField
                    label='Date of Birth'
                    value={tempData.dateOfBirth || ''}
                    onChange={(value) => updateTempData('dateOfBirth', value)}
                    type='date'
                  />
                  <EditableField
                    label='Date of Death'
                    value={tempData.dateOfDeath || ''}
                    onChange={(value) => updateTempData('dateOfDeath', value)}
                    type='date'
                  />
                </div>
              }
            >
              <div className='space-y-4'>
                <div>
                  <h3 className='text-sm font-medium text-gray-500'>
                    Full Name
                  </h3>
                  <p>{formatFullNameWithNickname(memorial)}</p>
                </div>

                <div>
                  <h3 className='text-sm font-medium text-gray-500'>
                    Date of Birth
                  </h3>
                  <p>
                    {memorial.dateOfBirth
                      ? formatDate(memorial.dateOfBirth)
                      : 'Not specified'}
                  </p>
                </div>

                <div>
                  <h3 className='text-sm font-medium text-gray-500'>
                    Date of Death
                  </h3>
                  <p>
                    {memorial.dateOfDeath
                      ? formatDate(memorial.dateOfDeath)
                      : 'Not specified'}
                  </p>
                </div>

                {memorial.memorialType && (
                  <div>
                    <h3 className='text-sm font-medium text-gray-500'>Type</h3>
                    <p className='capitalize'>{memorial.memorialType}</p>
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
            </EditableSection>
          )}

          {/* Service Information - Desktop version */}
          <EditableSection
            title='Service Information'
            isOwner={isOwner}
            isEditing={editingSections.has('service-info')}
            onStartEdit={() => startEditing('service-info')}
            onSave={() => saveSection('service-info')}
            onCancel={() => cancelEditing('service-info')}
            editForm={
              <div className='space-y-4'>
                <EditableField
                  label='Service Caption'
                  value={tempData.serviceCaption || ''}
                  onChange={(value) => updateTempData('serviceCaption', value)}
                  type='textarea'
                  placeholder='Memorial service details...'
                  maxLength={15000}
                />
                <EditableField
                  label='Service Date & Time'
                  value={tempData.serviceDate || ''}
                  onChange={(value) => updateTempData('serviceDate', value)}
                  type='datetime-local'
                />
                <EditableField
                  label='Location'
                  value={tempData.location || ''}
                  onChange={(value) => updateTempData('location', value)}
                  maxLength={500}
                />
                <EditableField
                  label='Address'
                  value={tempData.address || ''}
                  onChange={(value) => updateTempData('address', value)}
                  maxLength={500}
                  placeholder='Street address for Google Maps link...'
                />
                <EditableField
                  label='Service URL'
                  value={tempData.serviceUrl || ''}
                  onChange={(value) => updateTempData('serviceUrl', value)}
                  type='url'
                  placeholder='https://...'
                />
              </div>
            }
          >
            {memorial.serviceCaption ||
            memorial.serviceDate ||
            memorial.location ||
            memorial.address ||
            memorial.serviceUrl ? (
              <div className='space-y-4'>
                {memorial.serviceCaption && (
                  <div>
                    <p className='italic text-gray-700'>
                      {memorial.serviceCaption}
                    </p>
                  </div>
                )}

                {memorial.serviceDate && (
                  <div>
                    <h3 className='text-sm font-medium text-gray-500'>
                      Date & Time
                    </h3>
                    <p>{formatDateTime(memorial.serviceDate)}</p>
                  </div>
                )}

                {memorial.location && (
                  <div>
                    <h3 className='text-sm font-medium text-gray-500'>
                      Location
                    </h3>
                    {memorial.address ? (
                      <a
                        href={getGoogleMapsUrl(memorial.address)}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-blue-600 hover:underline hover:text-blue-800'
                      >
                        {memorial.location}
                      </a>
                    ) : (
                      <p>{memorial.location}</p>
                    )}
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
              </div>
            ) : isOwner ? (
              <p className='text-gray-500 italic'>
                Click to add service information...
              </p>
            ) : null}
          </EditableSection>
        </div>
      </div>
    </>
  );
}
