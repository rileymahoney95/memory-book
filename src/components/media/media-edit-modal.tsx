'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { MediaRecord } from '@/lib/dynamo/types/media.record';
import { MediaUpdateInput } from '@/lib/validation/media-schemas';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { validateTextContentLength } from '@/hooks/use-text-content-db';

interface MediaEditModalProps {
  media: MediaRecord;
  memorialId: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updateData: MediaUpdateInput) => Promise<void>;
}

export function MediaEditModal({
  media,
  memorialId,
  isOpen,
  onClose,
  onSave,
}: MediaEditModalProps) {
  const [formData, setFormData] = useState({
    caption: media.caption || '',
    textContent: media.textContent || '',
    contributorFirstName: media.contributorFirstName || '',
    contributorLastName: media.contributorLastName || '',
    contributorRelationship: media.contributorRelationship || '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // Validation for text content
  const textValidation = validateTextContentLength(formData.textContent);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate text content before submission
    if (media.mediaType === 'text' && !textValidation.isValid) {
      toast({
        variant: "destructive",
        title: "Text too long",
        description: `Text content must be 50,000 characters or less. Current: ${textValidation.characterCount} characters.`,
      });
      return;
    }
    
    setIsLoading(true);

    try {
      // Prepare update data - only include fields that have changed
      const updateData: MediaUpdateInput = {};
      
      if (formData.caption !== (media.caption || '')) {
        updateData.caption = formData.caption.trim() || undefined;
      }
      
      if (formData.textContent !== (media.textContent || '')) {
        updateData.textContent = formData.textContent.trim() || undefined;
      }
      
      if (formData.contributorFirstName !== (media.contributorFirstName || '')) {
        updateData.contributorFirstName = formData.contributorFirstName.trim() || undefined;
      }
      
      if (formData.contributorLastName !== (media.contributorLastName || '')) {
        updateData.contributorLastName = formData.contributorLastName.trim() || undefined;
      }
      
      if (formData.contributorRelationship !== (media.contributorRelationship || '')) {
        updateData.contributorRelationship = formData.contributorRelationship.trim() || undefined;
      }

      // Only proceed if there are changes
      if (Object.keys(updateData).length === 0) {
        toast({
          title: "No changes made",
          description: "No updates were necessary.",
        });
        onClose();
        return;
      }

      // Call the onSave callback with the update data
      // Parent component will handle optimistic updates and API call
      await onSave(updateData);
      onClose();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      
      toast({
        variant: "destructive",
        title: "Failed to update memory",
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Memory</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Caption Field */}
          <div>
            <Label htmlFor="caption">Caption</Label>
            <Textarea
              id="caption"
              value={formData.caption}
              onChange={(e) => setFormData(prev => ({ ...prev, caption: e.target.value }))}
              placeholder="Add a caption for this memory..."
              className="resize-none"
              rows={3}
              maxLength={500}
            />
            <p className="text-xs text-gray-500 mt-1">
              {formData.caption.length}/500 characters
            </p>
          </div>

          {/* Text Content Field (only for text memories) */}
          {media.mediaType === 'text' && (
            <div>
              <Label htmlFor="textContent">Story Content</Label>
              <Textarea
                id="textContent"
                value={formData.textContent}
                onChange={(e) => setFormData(prev => ({ ...prev, textContent: e.target.value }))}
                placeholder="Share your memory story..."
                className={`resize-none ${!textValidation.isValid ? 'border-red-500 focus:border-red-500' : ''}`}
                rows={8}
                maxLength={50000}
              />
              <div className="flex justify-between items-center text-xs mt-1">
                <span className="text-gray-500">
                  {textValidation.wordCount} words • {textValidation.characterCount}/50,000 characters
                </span>
                {textValidation.isNearLimit && (
                  <span className="text-amber-600 font-medium">
                    {textValidation.remainingCharacters} characters remaining
                  </span>
                )}
                {!textValidation.isValid && (
                  <span className="text-red-600 font-medium">
                    Too long ({Math.abs(textValidation.remainingCharacters)} characters over limit)
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Contributor Information */}
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-medium text-gray-700">
                Who is sharing this memory?
              </Label>
              <p className="text-xs text-gray-500 mt-1">
                This information helps others understand the connection to {media.mediaType === 'text' ? 'this story' : 'this memory'}.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="contributorFirstName">First Name</Label>
                <Input
                  id="contributorFirstName"
                  value={formData.contributorFirstName}
                  onChange={(e) => setFormData(prev => ({ ...prev, contributorFirstName: e.target.value }))}
                  placeholder="First name"
                  maxLength={50}
                />
              </div>
              
              <div>
                <Label htmlFor="contributorLastName">Last Name</Label>
                <Input
                  id="contributorLastName"
                  value={formData.contributorLastName}
                  onChange={(e) => setFormData(prev => ({ ...prev, contributorLastName: e.target.value }))}
                  placeholder="Last name"
                  maxLength={50}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="contributorRelationship">Relationship (optional)</Label>
              <Input
                id="contributorRelationship"
                value={formData.contributorRelationship}
                onChange={(e) => setFormData(prev => ({ ...prev, contributorRelationship: e.target.value }))}
                placeholder="e.g., Daughter, Best Friend, Colleague"
                maxLength={100}
              />
            </div>
          </div>


          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || (media.mediaType === 'text' && !textValidation.isValid)}
              className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}