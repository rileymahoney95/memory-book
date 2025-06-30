'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import Image from 'next/image'
import MemorialPhotoUpload from '@/components/memorial-photo-upload/memorial-photo-upload'

interface PhotoEditModalProps {
  isOpen: boolean
  onClose: () => void
  memorialId: string
  coverPhotoUrl?: string
  profilePhotoUrl?: string
  onPhotoUpdate: (photoType: 'cover' | 'profile', newUrl: string) => void
}

export function PhotoEditModal({
  isOpen,
  onClose,
  memorialId,
  coverPhotoUrl,
  profilePhotoUrl,
  onPhotoUpdate
}: PhotoEditModalProps) {
  const [activeTab, setActiveTab] = useState<'cover' | 'profile'>('cover')
  const [tempUrls, setTempUrls] = useState({
    cover: coverPhotoUrl,
    profile: profilePhotoUrl
  })

  const handlePhotoUpload = (photoType: 'cover' | 'profile', photoUrl: string) => {
    setTempUrls(prev => ({ ...prev, [photoType]: photoUrl }))
    onPhotoUpdate(photoType, photoUrl)
  }

  const handleClose = () => {
    // Reset temp URLs to original values
    setTempUrls({
      cover: coverPhotoUrl,
      profile: profilePhotoUrl
    })
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Memorial Photos</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Tab Navigation */}
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('cover')}
              className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'cover'
                  ? 'bg-white text-gray-900 shadow'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Cover Photo
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'profile'
                  ? 'bg-white text-gray-900 shadow'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Profile Photo
            </button>
          </div>

          {/* Cover Photo Tab */}
          {activeTab === 'cover' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Cover Photo</h3>
                <p className="text-sm text-gray-600 mb-4">
                  This photo will appear at the top of the memorial page as a banner.
                </p>
              </div>

              {/* Current Cover Photo Preview */}
              {tempUrls.cover && (
                <div className="relative aspect-[2/1] bg-gray-100 rounded-lg overflow-hidden mb-4">
                  <Image
                    src={tempUrls.cover}
                    alt="Current cover photo"
                    fill
                    className="object-cover"
                  />
                </div>
              )}

              {/* Upload Component */}
              <MemorialPhotoUpload
                memorialId={memorialId}
                isMainPhoto={false}
                coverIndex={0}
                onUploadComplete={(photoUrl) => handlePhotoUpload('cover', photoUrl)}
                existingPhotoUrl={tempUrls.cover}
              />
            </div>
          )}

          {/* Profile Photo Tab */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Profile Photo</h3>
                <p className="text-sm text-gray-600 mb-4">
                  This photo represents the person being memorialized and appears prominently on the page.
                </p>
              </div>

              {/* Current Profile Photo Preview */}
              {tempUrls.profile && (
                <div className="relative aspect-square bg-gray-100 rounded-lg overflow-hidden mb-4 max-w-xs mx-auto">
                  <Image
                    src={tempUrls.profile}
                    alt="Current profile photo"
                    fill
                    className="object-cover"
                  />
                </div>
              )}

              {/* Upload Component */}
              <MemorialPhotoUpload
                memorialId={memorialId}
                isMainPhoto={true}
                onUploadComplete={(photoUrl) => handlePhotoUpload('profile', photoUrl)}
                existingPhotoUrl={tempUrls.profile}
              />
            </div>
          )}

          {/* Footer */}
          <div className="flex justify-end space-x-3 pt-6 border-t">
            <Button variant="outline" onClick={handleClose}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}