'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Loader2, FileText, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { validateTextContentLength } from '@/hooks/use-text-content-db';

interface TextMemoryUploadProps {
  memorialId: string;
  onUploadComplete?: (textMemory: {
    uuid: string;
    memorialId: string;
    mediaType: string;
    textContent: string;
    caption?: string;
    contributorFirstName?: string;
    contributorLastName?: string;
    contributorRelationship?: string;
    createdAt: string;
    characterCount: number;
    wordCount: number;
  }) => void;
  onError?: (error: string) => void;
  buttonText?: string;
  buttonVariant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'link';
  className?: string;
}

export function TextMemoryUpload({
  memorialId,
  onUploadComplete,
  onError,
  buttonText = "Add Story",
  buttonVariant = "outline",
  className = "",
}: TextMemoryUploadProps) {
  const { data: session, status: sessionStatus } = useSession();
  const { toast } = useToast();
  
  const [isOpen, setIsOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [formData, setFormData] = useState({
    textContent: '',
    caption: '',
    contributorFirstName: '',
    contributorLastName: '',
    contributorRelationship: '',
  });

  // Validation for text content
  const textValidation = validateTextContentLength(formData.textContent);

  const resetForm = () => {
    setFormData({
      textContent: '',
      caption: '',
      contributorFirstName: '',
      contributorLastName: '',
      contributorRelationship: '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate text content
    if (!textValidation.isValid) {
      toast({
        variant: "destructive",
        title: "Text too long",
        description: `Text content must be 50,000 characters or less. Current: ${textValidation.characterCount} characters.`,
      });
      return;
    }

    // Validate required content
    if (!formData.textContent.trim()) {
      toast({
        variant: "destructive",
        title: "Story required",
        description: "Please enter your memory story before saving.",
      });
      return;
    }

    setIsUploading(true);

    const requestData = {
      memorialId,
      textContent: formData.textContent.trim(),
      caption: formData.caption.trim() || undefined,
      contributorFirstName: formData.contributorFirstName.trim() || undefined,
      contributorLastName: formData.contributorLastName.trim() || undefined,
      contributorRelationship: formData.contributorRelationship.trim() || undefined,
    };

    console.log('TextMemoryUpload: About to send request:', {
      memorialId,
      textContentLength: requestData.textContent?.length || 0,
      textContentPreview: requestData.textContent?.substring(0, 100) + '...',
      hasTextContent: !!requestData.textContent,
      caption: requestData.caption,
      contributorFirstName: requestData.contributorFirstName,
      contributorLastName: requestData.contributorLastName,
      contributorRelationship: requestData.contributorRelationship,
    });

    try {
      const response = await fetch('/api/media/text-upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      console.log('TextMemoryUpload: Response received:', {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Failed to create text memory: ${response.status}`);
      }

      const result = await response.json();
      
      console.log('TextMemoryUpload: Response data:', {
        success: result.success,
        hasData: !!result.data,
        uuid: result.data?.uuid,
        textContentLength: result.data?.textContent?.length || 0,
        hasTextContentInResponse: !!result.data?.textContent,
        characterCount: result.data?.characterCount,
        wordCount: result.data?.wordCount,
      });
      
      if (!result.success) {
        throw new Error(result.message || 'Failed to create text memory');
      }

      // Success!
      toast({
        title: "Story added successfully",
        description: `Your memory story has been saved with ${result.data.wordCount} words.`,
      });

      // Call completion callback
      if (onUploadComplete) {
        onUploadComplete(result.data);
      }

      // Close modal and reset form
      setIsOpen(false);
      resetForm();

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create text memory';
      
      toast({
        variant: "destructive",
        title: "Failed to save story",
        description: errorMessage,
      });

      if (onError) {
        onError(errorMessage);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (!isUploading) {
      setIsOpen(false);
      resetForm();
    }
  };

  // Don't render if session is loading or user is not authenticated
  if (sessionStatus === 'loading') {
    return (
      <Button variant={buttonVariant} disabled className={className}>
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        Loading...
      </Button>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (!((session as any)?.user as { id?: string })?.id) {
    return (
      <Button 
        variant={buttonVariant} 
        disabled 
        className={className}
        title="Please sign in to add stories"
      >
        <FileText className="h-4 w-4 mr-2" />
        {buttonText}
      </Button>
    );
  }

  return (
    <>
      <Button 
        variant={buttonVariant} 
        onClick={() => setIsOpen(true)}
        className={className}
      >
        <FileText className="h-4 w-4 mr-2" />
        {buttonText}
      </Button>

      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Share a Memory Story
            </DialogTitle>
          </DialogHeader>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Text Content Field */}
            <div>
              <Label htmlFor="textContent" className="text-base font-medium">
                Your Memory Story *
              </Label>
              <p className="text-sm text-gray-600 mb-3">
                Share a meaningful story, memory, or reflection about this person.
              </p>
              <Textarea
                id="textContent"
                value={formData.textContent}
                onChange={(e) => setFormData(prev => ({ ...prev, textContent: e.target.value }))}
                placeholder="I remember when..."
                className={`resize-none min-h-[200px] ${!textValidation.isValid ? 'border-red-500 focus:border-red-500' : ''}`}
                maxLength={50000}
                required
              />
              <div className="flex justify-between items-center text-xs mt-2">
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

            {/* Caption Field */}
            <div>
              <Label htmlFor="caption">Title or Caption (optional)</Label>
              <Input
                id="caption"
                value={formData.caption}
                onChange={(e) => setFormData(prev => ({ ...prev, caption: e.target.value }))}
                placeholder="A short title for this story..."
                maxLength={500}
              />
              <p className="text-xs text-gray-500 mt-1">
                {formData.caption.length}/500 characters
              </p>
            </div>

            {/* Contributor Information */}
            <div className="space-y-4 border-t pt-4">
              <div>
                <Label className="text-base font-medium text-gray-700">
                  Who is sharing this memory?
                </Label>
                <p className="text-sm text-gray-600 mt-1">
                  This information helps others understand your connection to this story.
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
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isUploading || !textValidation.isValid || !formData.textContent.trim()}
                className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving Story...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Save Story
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}