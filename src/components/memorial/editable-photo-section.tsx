'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PhotoEditModal } from './photo-edit-modal'

interface EditablePhotoSectionProps {
  memorialId: string
  coverPhotoUrl?: string
  profilePhotoUrl?: string
  isOwner: boolean
  onPhotoUpdate: (photoType: 'cover' | 'profile', newUrl: string) => void
}

export function EditablePhotoSection({
  memorialId,
  coverPhotoUrl,
  profilePhotoUrl,
  isOwner,
  onPhotoUpdate
}: EditablePhotoSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const router = useRouter()

  const handlePhotoUpdate = async (photoType: 'cover' | 'profile', newUrl: string) => {
    try {
      // Call the parent's update handler
      await onPhotoUpdate(photoType, newUrl)
      
      // Refresh the page to show the updated photo
      router.refresh()
      
      // Close the modal
      setIsModalOpen(false)
    } catch (error) {
      console.error(`Error updating ${photoType} photo:`, error)
    }
  }

  if (!isOwner) {
    return null
  }

  return (
    <div className="mb-6">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-blue-900">Edit Memorial Photos</h3>
            <p className="text-sm text-blue-700">Update your cover and profile photos</p>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors text-sm font-medium shadow-sm"
          >
            Edit Photos
          </button>
        </div>
      </div>

      <PhotoEditModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        memorialId={memorialId}
        coverPhotoUrl={coverPhotoUrl}
        profilePhotoUrl={profilePhotoUrl}
        onPhotoUpdate={handlePhotoUpdate}
      />
    </div>
  )
}