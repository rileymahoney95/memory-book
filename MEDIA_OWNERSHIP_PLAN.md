# Memory Ownership & Edit/Delete Actions Implementation Plan

## Overview

This document outlines a comprehensive plan to implement memory ownership functionality, allowing media contributors to edit and delete their own uploaded content while maintaining memorial owner privileges. The plan builds upon the existing authentication, database, and permission systems.

## Current State Analysis

### ✅ What Already Exists

**Authentication & Session Management**
- NextAuth.js with Google OAuth
- JWT-based sessions with 30-day expiration
- Robust server-side session validation utilities
- Comprehensive permission checking patterns

**Database Structure**
- Multi-table DynamoDB design with clear ownership fields
- Memorial ownership: `memorial.ownerUserId`
- Media ownership: `media.uploadedByUserId`
- Social ownership: `comment.userId`, `like.userId`

**Existing Edit/Delete Functionality**
- **Media Delete**: Memorial owners can delete any media (soft delete with audit trail)
- **Comment Edit/Delete**: Authors can edit (24hr window) or delete; memorial owners can delete
- **Like Toggle**: Authors can toggle their own likes
- **UI Components**: Confirmation dialogs, dropdown menus, edit patterns

### ❌ Key Gaps Identified

**Media Contributor Rights**
- Media contributors cannot edit or delete their own uploads
- Only memorial owners can perform media operations
- No caption editing functionality exists
- No text memory content editing capability

**API Infrastructure**
- Missing media update endpoints
- No `updateMedia` method in DynamoMediaClient
- No edit history tracking for media

**UI Components**
- No media action menus on memory cards
- No media edit modals or forms
- No integration with themed memory wall

## Implementation Strategy

### Phase 1: Backend API Infrastructure

#### 1.1 Create Media Update Endpoint
**File**: `/src/app/api/media/[memorialId]/[uuid]/route.ts`

```typescript
// PUT endpoint for media updates
export async function PUT(
  request: NextRequest,
  { params }: { params: { memorialId: string; uuid: string } }
) {
  try {
    const session = await requireAuthentication();
    const { memorialId, uuid } = params;
    
    // Validate memorial exists and get permissions
    const memorial = await memorialsClient.getMemorial(memorialId);
    const media = await mediaClient.getMedia(memorialId, uuid);
    
    // Check edit permissions
    if (!canEditMedia(session.user.id, media, memorial)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    
    // Parse and validate update data
    const updateData = await request.json();
    const validatedData = mediaUpdateSchema.parse(updateData);
    
    // Update media with audit trail
    const updatedMedia = await mediaClient.updateMedia(
      memorialId,
      uuid,
      validatedData,
      session.user.id
    );
    
    return NextResponse.json(updatedMedia);
  } catch (error) {
    return handleApiError(error);
  }
}
```

#### 1.2 Extend DynamoMediaClient
**File**: `/src/lib/dynamo/clients/media-client.ts`

```typescript
export class DynamoMediaClient {
  // ... existing methods

  async updateMedia(
    memorialId: string,
    uuid: string,
    updateData: MediaUpdateInput,
    updatedBy: string
  ): Promise<MediaRecord> {
    const updateExpression = [];
    const expressionAttributeNames = {};
    const expressionAttributeValues = {};
    
    // Build dynamic update expression
    if (updateData.caption) {
      updateExpression.push('#caption = :caption');
      expressionAttributeNames['#caption'] = 'caption';
      expressionAttributeValues[':caption'] = updateData.caption;
    }
    
    if (updateData.textContent) {
      updateExpression.push('#textContent = :textContent');
      expressionAttributeNames['#textContent'] = 'textContent';
      expressionAttributeValues[':textContent'] = updateData.textContent;
    }
    
    // Add audit fields
    updateExpression.push('#lastEditedAt = :lastEditedAt');
    updateExpression.push('#lastEditedBy = :lastEditedBy');
    expressionAttributeNames['#lastEditedAt'] = 'lastEditedAt';
    expressionAttributeNames['#lastEditedBy'] = 'lastEditedBy';
    expressionAttributeValues[':lastEditedAt'] = new Date().toISOString();
    expressionAttributeValues[':lastEditedBy'] = updatedBy;
    
    // Execute update
    const result = await this.dynamoClient.update({
      TableName: this.tableName,
      Key: { memorialId, uuid },
      UpdateExpression: `SET ${updateExpression.join(', ')}`,
      ExpressionAttributeNames: expressionAttributeNames,
      ExpressionAttributeValues: expressionAttributeValues,
      ReturnValues: 'ALL_NEW'
    }).promise();
    
    return result.Attributes as MediaRecord;
  }
}
```

#### 1.3 Permission Validation Logic
**File**: `/src/lib/permissions/media-permissions.ts`

```typescript
export function canEditMedia(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): boolean {
  // Memorial owners can edit any media
  if (memorial.ownerUserId === userId) {
    return true;
  }
  
  // Media contributors can edit their own media within time window
  if (media.uploadedByUserId === userId) {
    return isWithinEditWindow(media.createdAt);
  }
  
  return false;
}

export function canDeleteMedia(
  userId: string,
  media: MediaRecord,
  memorial: MemorialRecord
): boolean {
  // Memorial owners can delete any media
  if (memorial.ownerUserId === userId) {
    return true;
  }
  
  // Media contributors can delete their own media within time window
  if (media.uploadedByUserId === userId) {
    return isWithinEditWindow(media.createdAt);
  }
  
  return false;
}

function isWithinEditWindow(createdAt: string): boolean {
  const created = new Date(createdAt);
  const now = new Date();
  const diffHours = (now.getTime() - created.getTime()) / (1000 * 60 * 60);
  return diffHours <= 24; // 24-hour edit window
}
```

### Phase 2: Database Schema Updates

#### 2.1 MediaRecord Extensions
**File**: `/src/lib/dynamo/types/media.record.ts`

```typescript
export interface MediaRecord {
  // ... existing fields
  
  // New audit fields
  lastEditedAt?: string;
  lastEditedBy?: string;
  editHistory?: EditHistoryEntry[];
  
  // Enhanced contributor fields
  contributorFirstName?: string;
  contributorLastName?: string;
  contributorRelationship?: string;
}

export interface EditHistoryEntry {
  editedAt: string;
  editedBy: string;
  field: string;
  oldValue?: string;
  newValue?: string;
}
```

#### 2.2 Validation Schemas
**File**: `/src/lib/validation/media-schemas.ts`

```typescript
import { z } from 'zod';

export const mediaUpdateSchema = z.object({
  caption: z.string().max(500).optional(),
  textContent: z.string().max(50000).optional(),
  contributorFirstName: z.string().max(50).optional(),
  contributorLastName: z.string().max(50).optional(),
  contributorRelationship: z.string().max(100).optional(),
});

export type MediaUpdateInput = z.infer<typeof mediaUpdateSchema>;
```

### Phase 3: UI Components Development

#### 3.1 MediaActionMenu Component
**File**: `/src/components/media/media-action-menu.tsx`

```typescript
import { useState } from 'react';
import { MoreHorizontal, Edit, Trash2 } from 'lucide-react';
import { DropdownMenu } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

interface MediaActionMenuProps {
  media: MediaRecord;
  memorial: MemorialRecord;
  currentUserId: string;
  onEdit: () => void;
  onDelete: () => void;
}

export function MediaActionMenu({
  media,
  memorial,
  currentUserId,
  onEdit,
  onDelete
}: MediaActionMenuProps) {
  const canEdit = canEditMedia(currentUserId, media, memorial);
  const canDelete = canDeleteMedia(currentUserId, media, memorial);
  
  if (!canEdit && !canDelete) {
    return null;
  }
  
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenu.Trigger>
      
      <DropdownMenu.Content align="end">
        {canEdit && (
          <DropdownMenu.Item onClick={onEdit}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </DropdownMenu.Item>
        )}
        
        {canDelete && (
          <DropdownMenu.Item onClick={onDelete} className="text-red-600">
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenu.Item>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}
```

#### 3.2 MediaEditModal Component
**File**: `/src/components/media/media-edit-modal.tsx`

```typescript
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface MediaEditModalProps {
  media: MediaRecord;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: MediaUpdateInput) => Promise<void>;
}

export function MediaEditModal({
  media,
  isOpen,
  onClose,
  onSave
}: MediaEditModalProps) {
  const [formData, setFormData] = useState({
    caption: media.caption || '',
    textContent: media.textContent || '',
    contributorFirstName: media.contributorFirstName || '',
    contributorLastName: media.contributorLastName || '',
  });
  
  const [isLoading, setIsLoading] = useState(false);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <Dialog.Content className="sm:max-w-[600px]">
        <Dialog.Header>
          <Dialog.Title>Edit Memory</Dialog.Title>
        </Dialog.Header>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Caption Field */}
          <div>
            <Label htmlFor="caption">Caption</Label>
            <Textarea
              id="caption"
              value={formData.caption}
              onChange={(e) => setFormData(prev => ({ ...prev, caption: e.target.value }))}
              placeholder="Add a caption..."
              className="resize-none"
              rows={3}
            />
          </div>
          
          {/* Text Content Field (for text memories) */}
          {media.type === 'text' && (
            <div>
              <Label htmlFor="textContent">Story Content</Label>
              <Textarea
                id="textContent"
                value={formData.textContent}
                onChange={(e) => setFormData(prev => ({ ...prev, textContent: e.target.value }))}
                placeholder="Share your memory..."
                className="resize-none"
                rows={8}
              />
            </div>
          )}
          
          {/* Contributor Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="contributorFirstName">First Name</Label>
              <Input
                id="contributorFirstName"
                value={formData.contributorFirstName}
                onChange={(e) => setFormData(prev => ({ ...prev, contributorFirstName: e.target.value }))}
                placeholder="First name"
              />
            </div>
            
            <div>
              <Label htmlFor="contributorLastName">Last Name</Label>
              <Input
                id="contributorLastName"
                value={formData.contributorLastName}
                onChange={(e) => setFormData(prev => ({ ...prev, contributorLastName: e.target.value }))}
                placeholder="Last name"
              />
            </div>
          </div>
          
          <Dialog.Footer>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save Changes'}
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Content>
    </Dialog>
  );
}
```

### Phase 4: Integration with Themed Memory Wall

#### 4.1 Enhanced Memory Cards
**File**: `/src/app/(pages)/memorial/[id]/memories/themed-memory-wall.tsx`

```typescript
// Add to memory card rendering
<div className="relative">
  {/* Existing memory content */}
  
  {/* Action Menu */}
  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
    <MediaActionMenu
      media={memory}
      memorial={memorial}
      currentUserId={currentUserId}
      onEdit={() => handleEditMemory(memory)}
      onDelete={() => handleDeleteMemory(memory)}
    />
  </div>
  
  {/* Ownership Indicator */}
  {memory.uploadedByUserId === currentUserId && (
    <div className="absolute bottom-2 left-2 bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
      Your memory
    </div>
  )}
</div>
```

#### 4.2 State Management
```typescript
// Add to component state
const [editingMemory, setEditingMemory] = useState<MediaRecord | null>(null);
const [isEditModalOpen, setIsEditModalOpen] = useState(false);

// Edit handler
const handleEditMemory = (memory: MediaRecord) => {
  setEditingMemory(memory);
  setIsEditModalOpen(true);
};

// Save handler
const handleSaveMemory = async (updates: MediaUpdateInput) => {
  if (!editingMemory) return;
  
  try {
    const response = await fetch(`/api/media/${memorialId}/${editingMemory.uuid}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    
    if (!response.ok) throw new Error('Failed to update memory');
    
    const updatedMemory = await response.json();
    
    // Update local state
    setMemories(prev => 
      prev.map(m => m.id === editingMemory.id ? updatedMemory : m)
    );
    
    setIsEditModalOpen(false);
    setEditingMemory(null);
  } catch (error) {
    // Handle error
  }
};
```

### Phase 5: Security & Validation

#### 5.1 Rate Limiting
```typescript
// Add to API middleware
import { rateLimit } from '@/lib/rate-limit';

const editRateLimit = rateLimit({
  interval: 60 * 1000, // 1 minute
  uniqueTokenPerInterval: 100,
  maxRequests: 10, // 10 edits per minute
});

// Apply in media update endpoint
await editRateLimit.check(response, 10, session.user.id);
```

#### 5.2 Input Sanitization
```typescript
// Add to validation schemas
import DOMPurify from 'isomorphic-dompurify';

const sanitizeInput = (input: string): string => {
  return DOMPurify.sanitize(input, { ALLOWED_TAGS: [] });
};

// Apply in update handler
const sanitizedData = {
  ...validatedData,
  caption: validatedData.caption ? sanitizeInput(validatedData.caption) : undefined,
  textContent: validatedData.textContent ? sanitizeInput(validatedData.textContent) : undefined,
};
```

### Phase 6: Testing Strategy

#### 6.1 Unit Tests
- Permission validation logic
- Database client methods
- Input validation and sanitization
- Component rendering with different permission states

#### 6.2 Integration Tests
- API endpoint functionality
- Database operations
- Authentication flow
- Permission checking

#### 6.3 E2E Tests
- Complete edit/delete workflows
- Different user roles (owner vs contributor)
- Mobile responsiveness
- Error handling scenarios

## Migration Plan

### Step 1: Database Schema Updates
- Add new fields to MediaRecord interface
- Update existing records to include default values
- Test backward compatibility

### Step 2: API Development
- Implement media update endpoint
- Add rate limiting and validation
- Test with existing data

### Step 3: UI Components
- Build and test components in isolation
- Integrate with existing design system
- Test responsive behavior

### Step 4: Integration
- Connect components to themed memory wall
- Test state management
- Verify permissions work correctly

### Step 5: Security Review
- Penetration testing
- Permission bypass testing
- Rate limiting validation

### Step 6: User Testing
- Test with real users
- Gather feedback on UX
- Iterate on design

## Success Metrics

### Functional Requirements
- ✅ Contributors can edit their own media within 24 hours
- ✅ Memorial owners retain full control over their memorials
- ✅ All edit/delete operations are properly audited
- ✅ UI is intuitive and accessible

### Non-Functional Requirements
- ✅ Edit operations complete within 2 seconds
- ✅ No security vulnerabilities in permission system
- ✅ Mobile-responsive design works on all devices
- ✅ System handles concurrent edits gracefully

### User Experience Goals
- ✅ Clear visual indicators for ownership
- ✅ Grief-sensitive design language
- ✅ Helpful error messages and guidance
- ✅ Seamless integration with existing features

## Risk Mitigation

### Technical Risks
- **Database conflicts**: Implement optimistic locking
- **Permission bypass**: Comprehensive testing and code review
- **Performance impact**: Index optimization and caching

### UX Risks
- **Confusing permissions**: Clear visual indicators and help text
- **Accidental deletions**: Confirmation dialogs and undo functionality
- **Mobile usability**: Thorough mobile testing

### Security Risks
- **Unauthorized access**: Multiple layers of permission checking
- **Data integrity**: Input validation and sanitization
- **Audit trail**: Comprehensive logging of all operations

## Conclusion

This implementation plan provides a comprehensive approach to adding memory ownership functionality while maintaining the existing security and user experience standards. The phased approach allows for incremental development and testing, reducing risk while ensuring high-quality implementation.

The plan leverages existing patterns from the comments system while extending them to handle the unique requirements of media ownership. The result will be a more empowering experience for memory contributors while maintaining the memorial owner's control over their space.