'use client'

import { useState, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { PhotoEditModal } from './photo-edit-modal'

interface PhotoHoverOverlayProps {
  memorialId: string
  coverPhotoUrl?: string
  profilePhotoUrl?: string
  isOwner: boolean
  children: ReactNode
  photoType?: 'cover' | 'profile'
}

export function PhotoHoverOverlay({
  memorialId,
  coverPhotoUrl,
  profilePhotoUrl,
  isOwner,
  children,
  photoType
}: PhotoHoverOverlayProps) {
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
      
      // Close the modal
      setIsModalOpen(false)
      
      console.log(`${photoType} photo updated successfully`)
    } catch (error) {
      console.error(`Error updating ${photoType} photo:`, error)
    }
  }

  const handleClick = () => {
    if (isOwner) {
      setIsModalOpen(true)
    }
  }

  return (
    <>
      <div 
        className={`relative ${isOwner ? 'group cursor-pointer' : ''}`}
        onClick={handleClick}
      >
        {children}
        
        {isOwner && (
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <div className={`bg-white/90 backdrop-blur-sm rounded-full p-3 shadow-lg ${photoType === 'profile' ? 'rounded-full' : ''}`}>
              <Pencil className="h-6 w-6 text-gray-700" />
            </div>
          </div>
        )}
      </div>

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