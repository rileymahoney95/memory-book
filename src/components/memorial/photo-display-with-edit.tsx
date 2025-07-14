'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import Image from 'next/image'
import { PhotoEditModal } from './photo-edit-modal'

interface PhotoDisplayWithEditProps {
  memorialId: string
  coverPhotoUrl?: string
  profilePhotoUrl?: string
  isOwner: boolean
  fullName: string
}

export function PhotoDisplayWithEdit({
  memorialId,
  coverPhotoUrl,
  profilePhotoUrl,
  isOwner,
  fullName
}: PhotoDisplayWithEditProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const router = useRouter()

  const handlePhotoUpdate = async (photoType: 'cover' | 'profile', newUrl: string) => {
    try {
      const updateData: Record<string, unknown> = {}
      
      if (photoType === 'cover') {
        updateData.coverPhotos = [newUrl]
      } else {
        updateData.memorialPhoto = newUrl
      }
      
      const response = await fetch(`/api/memorial/${memorialId}/update`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to update photo')
      }

      // Refresh the page to show the updated photo
      router.refresh()
      
      console.log(`${photoType} photo updated successfully`)
    } catch (error) {
      console.error(`Error updating ${photoType} photo:`, error)
    }
  }

  const heroStyle = coverPhotoUrl
    ? { backgroundImage: `url('${coverPhotoUrl}')` }
    : { background: 'linear-gradient(to bottom, #f0f4f8, #d9e2ec)' }

  return (
    <>
      {/* Hero Banner with Edit Indicator */}
      <div 
        className={`w-full h-80 bg-cover bg-center relative ${isOwner ? 'group cursor-pointer' : ''}`}
        style={heroStyle}
        onClick={isOwner ? () => setIsModalOpen(true) : undefined}
      >
        {isOwner && (
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <div className="bg-white/90 backdrop-blur-sm rounded-full p-3 shadow-lg">
              <Pencil className="h-6 w-6 text-gray-700" />
            </div>
          </div>
        )}
      </div>

      {/* Memorial Header with Profile Photo Edit */}
      <div className='relative text-center -mt-20 mb-8'>
        {/* Profile Photo with Edit Indicator */}
        <div 
          className={`relative w-36 h-36 mx-auto mb-4 rounded-full overflow-hidden bg-white border-4 border-white shadow-md ${isOwner ? 'group cursor-pointer' : ''}`}
          onClick={isOwner ? () => setIsModalOpen(true) : undefined}
        >
          {profilePhotoUrl ? (
            <Image
              src={profilePhotoUrl}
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
          
          {isOwner && (
            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-full">
              <div className="bg-white/90 backdrop-blur-sm rounded-full p-2 shadow-lg">
                <Pencil className="h-4 w-4 text-gray-700" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Photo Edit Modal */}
      {isOwner && (
        <PhotoEditModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          memorialId={memorialId}
          coverPhotoUrl={coverPhotoUrl}
          profilePhotoUrl={profilePhotoUrl}
          onPhotoUpdate={handlePhotoUpdate}
        />
      )}
    </>
  )
}