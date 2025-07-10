# Text Memory Storage Refactor: S3 to DynamoDB-Primary

## 🔍 **Problem Statement**

**Current Issue**: Text memory editing doesn't work because of storage architecture inconsistency.

### Root Cause Analysis
- **Text Storage**: .txt files stored in S3 with optional DynamoDB `textContent` caching
- **Reading Flow**: `useTextContent` hook → `/api/media/[...key]` → Direct S3 fetch
- **Writing Flow**: `updateMedia` API → Updates DynamoDB `textContent` field only
- **The Problem**: When users edit text, DynamoDB gets updated but S3 file remains unchanged
- **Result**: Users see old content because reading still fetches from S3

### Current Architecture Issues
1. **Dual Storage**: Text exists in both S3 and DynamoDB without synchronization
2. **Read/Write Mismatch**: Reading from S3, writing to DynamoDB
3. **Cache Invalidation**: No mechanism to sync S3 and DynamoDB content
4. **Performance Overhead**: Every text display requires S3 API call
5. **Edit History Inconsistency**: Edit tracking in DynamoDB doesn't reflect actual displayed content

## 🎯 **Solution: DynamoDB-Primary Architecture**

### Target Architecture
- **Primary Storage**: `MediaRecord.textContent` field in DynamoDB
- **Backup Storage**: S3 files for archival/migration purposes only
- **Single Source of Truth**: DynamoDB becomes authoritative for all text content
- **Performance**: Direct database reads, no API overhead for text display
- **Consistency**: Edits immediately visible, proper edit history tracking

### Benefits
1. **Immediate Edit Consistency**: Changes visible instantly
2. **Performance Improvement**: 50-80% faster text loading
3. **Simplified Architecture**: Eliminates dual-storage complexity
4. **Better Caching**: Can implement aggressive DynamoDB-level caching
5. **Reliable Edit History**: True audit trail of content changes
6. **Cost Optimization**: Reduced S3 API calls and data transfer costs

## 📋 **Comprehensive Implementation Plan**

### **Phase 1: Data Migration & Preparation**

#### 1.1 S3 to DynamoDB Migration Script
```typescript
// Migration utility: /scripts/migrate-text-memories.ts
interface MigrationResult {
  processed: number;
  successful: number;
  failed: Array<{ uuid: string; error: string }>;
  sizingAnalysis: {
    averageSize: number;
    maxSize: number;
    totalCharacters: number;
  };
}

async function migrateTextMemories(): Promise<MigrationResult> {
  // 1. Query all media records where mediaType='text'
  // 2. For each record with s3Key but no textContent:
  //    - Fetch content from S3
  //    - Validate character count (<= 50K)
  //    - Update DynamoDB textContent field
  //    - Preserve original S3 file as backup
  //    - Log migration status
}
```

#### 1.2 Data Validation & Analysis
- **Character Limit Validation**: Ensure all text content fits within 50,000 character limit
- **Content Integrity**: Verify S3 content matches expected format
- **Size Analysis**: Analyze content distribution for optimization
- **Backup Strategy**: Create complete backup before migration

#### 1.3 Rollback Preparation
- **Backup All Data**: Complete DynamoDB and S3 backup
- **Rollback Script**: Ability to revert changes if issues arise
- **Testing Environment**: Full migration test on staging data

### **Phase 2: Backend Infrastructure Updates**

#### 2.1 Enhanced API Endpoints

**New Content-Specific Endpoint**:
```typescript
// /api/media/[memorialId]/[uuid]/content
// GET: Returns textContent from DynamoDB with metadata
// Response: { textContent: string, lastEditedAt: string, wordCount: number }

export async function GET(request: NextRequest, { params }) {
  const { memorialId, uuid } = params;
  
  // 1. Verify permissions
  // 2. Get media record from DynamoDB
  // 3. Return textContent field directly
  // 4. Add caching headers for performance
}
```

**Enhanced Update Endpoint**:
```typescript
// /api/media/[memorialId]/[uuid]
// PUT: Enhanced to handle DynamoDB-primary flow

export async function PUT(request: NextRequest, { params }) {
  // 1. Update DynamoDB textContent field
  // 2. Update edit history
  // 3. Optional: Backup to S3 for archival
  // 4. Invalidate relevant caches
  // 5. Return updated content with metadata
}
```

#### 2.2 Database Client Enhancements

**Enhanced Media Client**:
```typescript
// /lib/dynamo/media-client.ts additions

class DynamoMediaClient {
  // New method for text-specific operations
  async getTextContent(memorialId: string, uuid: string): Promise<{
    textContent: string;
    lastEditedAt?: string;
    wordCount: number;
    characterCount: number;
  }> {
    // Optimized query for text content only
  }

  // Enhanced update for text content
  async updateTextContent(
    memorialId: string,
    uuid: string,
    newContent: string,
    updatedBy: string,
    changeReason?: string
  ): Promise<MediaRecord> {
    // 1. Update textContent field
    // 2. Create edit history entry
    // 3. Update metadata (wordCount, characterCount)
    // 4. Optional S3 backup
  }
}
```

#### 2.3 Validation Enhancements

**Content Validation**:
```typescript
// /lib/validation/text-content-schemas.ts

export const textContentUpdateSchema = z.object({
  textContent: z.string()
    .max(50000, 'Text content must be 50,000 characters or less')
    .transform(sanitizeTextContent),
  changeReason: z.string()
    .max(200, 'Change reason must be 200 characters or less')
    .optional(),
});

// Real-time validation for UI
export const validateTextContentLength = (content: string) => ({
  isValid: content.length <= 50000,
  characterCount: content.length,
  wordCount: content.split(/\s+/).length,
  remainingCharacters: 50000 - content.length,
});
```

### **Phase 3: Frontend Infrastructure Updates**

#### 3.1 New DynamoDB-First Hook

**Primary Text Content Hook**:
```typescript
// /hooks/use-text-content-db.ts

interface TextContentState {
  content: string | null;
  loading: boolean;
  error: string | null;
  lastEditedAt?: string;
  wordCount?: number;
  characterCount?: number;
}

export function useTextContentFromDB(
  memorialId: string, 
  uuid: string,
  options: {
    enabled?: boolean;
    refreshInterval?: number;
  } = {}
) {
  // 1. Fetch from DynamoDB via API
  // 2. Implement React Query for caching
  // 3. Handle real-time updates
  // 4. Provide editing state management
}

// Legacy hook for backward compatibility
export function useTextContent(s3Key: string | null, enabled: boolean = true) {
  // Gradually deprecate, add migration warnings
}
```

#### 3.2 Enhanced Edit Experience

**Real-time Edit Modal**:
```typescript
// /components/media/text-edit-modal.tsx

export function TextEditModal({ media, onSave, onClose }) {
  const [content, setContent] = useState(media.textContent || '');
  const [changeReason, setChangeReason] = useState('');
  const validation = validateTextContentLength(content);
  
  // Features:
  // - Real-time character/word count
  // - Auto-save drafts to localStorage
  // - Optimistic updates with rollback
  // - Edit conflict detection
  // - Rich text formatting options
}
```

#### 3.3 Performance Optimizations

**Caching Strategy**:
```typescript
// /lib/cache/text-content-cache.ts

class TextContentCache {
  // 1. Browser localStorage for drafts
  // 2. React Query for server state
  // 3. Optimistic updates for editing
  // 4. Cache invalidation strategies
}
```

### **Phase 4: Component Integration**

#### 4.1 Updated ThemedMemoryWall

**Text Memory Display**:
```typescript
// Updated TextMemoryPreview component
const TextMemoryPreview: React.FC<TextMemoryPreviewProps> = ({ memory }) => {
  // Switch from useTextContent to useTextContentFromDB
  const { content, loading, error } = useTextContentFromDB(
    memory.memorialId,
    memory.uuid
  );
  
  // Improved loading states and error handling
  // Optimistic updates for edits
  // Real-time content updates
};
```

#### 4.2 Upload Flow Updates

**Text Memory Creation**:
```typescript
// /components/media-upload/text-memory-upload.tsx

export function TextMemoryUpload({ memorialId, onUploadComplete }) {
  // 1. Direct DynamoDB storage (no S3 upload)
  // 2. Real-time validation
  // 3. Draft auto-save
  // 4. Rich formatting options
}
```

### **Phase 5: S3 Transition Strategy**

#### 5.1 Legacy Support

**Backward Compatibility**:
```typescript
// Gradual migration approach
const getTextContent = async (media: MediaRecord) => {
  // 1. Check if textContent exists in DynamoDB
  if (media.textContent) {
    return media.textContent; // DynamoDB-primary
  }
  
  // 2. Fallback to S3 for unmigrated content
  if (media.s3Key) {
    const s3Content = await fetchFromS3(media.s3Key);
    // 3. Opportunistic migration: store in DynamoDB for next time
    await migrateTextContent(media.memorialId, media.uuid, s3Content);
    return s3Content;
  }
  
  return null;
};
```

#### 5.2 S3 Archival Strategy

**Optional S3 Backup**:
```typescript
// /lib/s3/text-backup.ts

class TextBackupService {
  async backupTextToDynamoDB(memorialId: string, uuid: string, content: string) {
    // Optional: Keep S3 file synchronized for archival
    // Async operation, doesn't block main flow
  }
  
  async cleanupLegacyS3Files() {
    // Remove old .txt files after successful migration
    // Keep recent backups for safety
  }
}
```

### **Phase 6: Performance & Monitoring**

#### 6.1 Performance Optimization

**Caching Strategy**:
- **DynamoDB**: Enable DAX caching for frequently accessed content
- **Browser**: Aggressive caching with proper invalidation
- **CDN**: Consider CloudFront for static content metadata

**Database Optimization**:
- **Indexes**: Optimize queries for text content retrieval
- **Compression**: Consider content compression for large text
- **Pagination**: Efficient loading for memory walls

#### 6.2 Monitoring & Analytics

**Performance Metrics**:
```typescript
// Track key metrics
interface TextMemoryMetrics {
  averageLoadTime: number;
  editSuccessRate: number;
  cachingEffectiveness: number;
  migrationProgress: number;
  userSatisfaction: number;
}
```

**Health Checks**:
- Monitor edit functionality
- Track migration progress
- Alert on data inconsistencies
- Performance regression detection

## 🧪 **Testing Strategy**

### Unit Testing
- **Migration Scripts**: Verify data integrity
- **API Endpoints**: Test CRUD operations
- **Hooks**: Test state management and caching
- **Components**: Test user interactions

### Integration Testing
- **End-to-End Edit Flow**: Create → Edit → Save → Display
- **Migration Process**: S3 → DynamoDB transfer
- **Fallback Scenarios**: DynamoDB failure → S3 fallback
- **Performance Testing**: Load times and caching

### User Acceptance Testing
- **Edit Experience**: Immediate visibility of changes
- **Content Preservation**: No data loss during migration
- **Performance**: Faster loading times
- **Mobile Experience**: Touch-friendly editing

## 📊 **Success Metrics**

### Technical KPIs
- **Edit Success Rate**: 99.9% successful edits
- **Load Time Improvement**: 50-80% faster text loading
- **Data Consistency**: 100% edit→display consistency
- **Migration Success**: 99.9% successful content migration

### User Experience KPIs
- **Edit Completion Rate**: Increased edit attempts
- **Content Creation**: More text memories created
- **User Satisfaction**: Positive feedback on edit experience
- **Support Tickets**: Reduced edit-related issues

## ⚠️ **Risk Assessment & Mitigation**

### Technical Risks
1. **Data Loss During Migration**
   - Mitigation: Comprehensive backups, staged rollout
2. **DynamoDB Item Size Limits**
   - Mitigation: 50K character validation, content compression
3. **Performance Regression**
   - Mitigation: Extensive performance testing, caching strategy
4. **Edit Conflicts**
   - Mitigation: Optimistic locking, conflict resolution UI

### Business Risks
1. **User Disruption During Migration**
   - Mitigation: Off-peak migration, gradual rollout
2. **Feature Downtime**
   - Mitigation: Backward compatibility, quick rollback plan
3. **Content Corruption**
   - Mitigation: Multiple backups, validation checks

## 📅 **Implementation Timeline**

### Week 1-2: Foundation & Migration
- [ ] Data analysis and migration script development
- [ ] Comprehensive backup strategy
- [ ] Migration testing on staging environment
- [ ] Execute production data migration

### Week 3-4: Backend Development
- [ ] Enhanced API endpoints
- [ ] Database client improvements
- [ ] Validation enhancements
- [ ] Performance optimizations

### Week 5-6: Frontend Development
- [ ] New DynamoDB-first hooks
- [ ] Enhanced edit modal
- [ ] Component updates
- [ ] Caching implementation

### Week 7-8: Integration & Testing
- [ ] End-to-end testing
- [ ] Performance validation
- [ ] User acceptance testing
- [ ] Bug fixes and optimizations

### Week 9-10: Deployment & Monitoring
- [ ] Gradual production rollout
- [ ] Performance monitoring
- [ ] User feedback collection
- [ ] Final optimizations

## 🎯 **Expected Outcomes**

### Immediate Benefits
- **Text editing works correctly**: Users can edit and see changes immediately
- **Improved performance**: Faster text loading and display
- **Better user experience**: Seamless editing without page refreshes

### Long-term Benefits
- **Simplified architecture**: Single source of truth for text content
- **Enhanced scalability**: Better performance under load
- **Cost optimization**: Reduced S3 API calls and data transfer
- **Foundation for features**: Enables real-time collaboration, version history

### Technical Debt Reduction
- **Architecture cleanup**: Eliminates dual-storage complexity
- **Code simplification**: Removes S3-specific text handling
- **Maintenance reduction**: Fewer moving parts to maintain

## 📚 **Documentation Updates**

### Developer Documentation
- **Architecture Guide**: Updated data flow diagrams
- **API Documentation**: New endpoints and enhanced functionality
- **Migration Guide**: Step-by-step migration process
- **Troubleshooting**: Common issues and solutions

### User Documentation
- **Feature Guide**: Updated text editing instructions
- **Performance Benefits**: Explanation of improvements
- **FAQ**: Common questions about the changes

This comprehensive refactor will solve the text editing issue while significantly improving the overall text memory experience in MemoryBook.