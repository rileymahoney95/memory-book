# Memorial URL Slug Implementation Plan

## Overview

Transform the current UUID-based memorial routing system from `/memorial/89496519-a831-4ac6-8fb0-44f5bc305c6a` to user-friendly slug-based URLs like `/memorial/louie-mahoney` while maintaining full backward compatibility.

## Current State Analysis

### Existing Infrastructure
- ✅ **Slug field exists**: `MemorialRecord` interface already has a `slug: string` field
- ✅ **UUID routing**: Current `/memorial/[id]/page.tsx` uses UUID-based routing
- ✅ **Database client**: `DynamoMemorialsClient` has `getMemorial(memorialId)` method
- ✅ **Related routes**: `/memories/` and `/memories/share/` sub-routes exist

### Current Route Structure
```
/memorial/[id]/page.tsx                    # Main memorial page
/memorial/[id]/memories/page.tsx           # Memory wall
/memorial/[id]/memories/share/page.tsx     # Share page
/memorial/[id]/memories/themed-page.tsx    # Themed memory wall
```

## Implementation Strategy

### Approach: Dual-Format Route Handler (Industry Standard)

Instead of creating a separate mapping table, we'll use the industry-standard approach:

1. **Single route handler** that accepts both UUID and slug formats
2. **Detection logic** to differentiate between UUID and slug patterns
3. **Fallback system** that maintains backward compatibility
4. **Database optimization** using existing slug field

### Benefits of This Approach
- ✅ **No additional database tables** required
- ✅ **Backward compatibility** preserved
- ✅ **Single route maintenance** point
- ✅ **Performance efficient** (no extra lookups)
- ✅ **SEO friendly** slug URLs
- ✅ **Industry standard** pattern

## Phase 1: Database Enhancement

### 1.1 Add Slug Lookup Method
**File:** `src/lib/dynamo/memorials-client.ts`

```typescript
async getMemorialBySlug(slug: string): Promise<MemorialRecord | null> {
  // Use scan with filter for slug lookup
  // Consider adding GSI for better performance in future
}
```

### 1.2 Add Slug Validation
**File:** `src/lib/dynamo/memorials-client.ts`

```typescript
async isSlugUnique(slug: string): Promise<boolean> {
  // Check if slug already exists in database
}

async generateUniqueSlug(firstName: string, lastName: string): Promise<string> {
  // Generate slug and handle conflicts with numbering
}
```

### 1.3 Slug Generation Utilities
**File:** `src/lib/utils/slug-utils.ts`

```typescript
export function generateSlug(firstName: string, lastName: string): string {
  // Create URL-safe slug from names
  // Handle special characters, spaces, accents
  // Return lowercase-hyphenated format
}

export function isUuidFormat(identifier: string): boolean {
  // UUID pattern: 8-4-4-4-12 hexadecimal characters
  // Return true if matches UUID format
}
```

## Phase 2: Route Handler Updates

### 2.1 Enhanced Memorial Page
**File:** `src/app/(pages)/memorial/[id]/page.tsx`

```typescript
export default async function MemorialPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string }>;
}) {
  const resolvedParams = await params;
  const session = await getServerSession(authOptions);
  const memorialsClient = new DynamoMemorialsClient();
  
  // Enhanced lookup logic
  let memorial: MemorialRecord | null = null;
  
  if (isUuidFormat(resolvedParams.id)) {
    // UUID format - use existing method
    memorial = await memorialsClient.getMemorial(resolvedParams.id);
  } else {
    // Slug format - use new method
    memorial = await memorialsClient.getMemorialBySlug(resolvedParams.id);
  }
  
  // ... rest of existing logic
}
```

### 2.2 Update Related Routes
**Files to update:**
- `src/app/(pages)/memorial/[id]/memories/page.tsx`
- `src/app/(pages)/memorial/[id]/memories/share/page.tsx`
- `src/app/(pages)/memorial/[id]/memories/themed-page.tsx`

**Pattern:** Apply same dual-format detection logic to all related routes.

## Phase 3: Memorial Creation Enhancement

### 3.1 Update Memorial Creation
**File:** `src/app/(pages)/onboarding/create-memorial/create-memorial-form.tsx`

```typescript
// During memorial creation:
const slug = await memorialsClient.generateUniqueSlug(firstName, lastName);
const memorial = await memorialsClient.createMemorial({
  ...memorialData,
  slug: slug
});

// Redirect to slug-based URL
router.push(`/memorial/${slug}`);
```

### 3.2 Handle Slug Conflicts
**Conflict Resolution Strategy:**
- `john-doe` → `john-doe-2` → `john-doe-3`
- Consider adding birth year for better disambiguation: `john-doe-1985`

## Phase 4: Link Generation Updates

### 4.1 Internal Link Updates
**Files to update:**
- Search results components
- Navigation components
- Share functionality
- Any hardcoded memorial links

**Pattern:** Use slug instead of UUID for all internal links.

### 4.2 Canonical URL Implementation
**File:** `src/app/(pages)/memorial/[id]/page.tsx`

```typescript
// Add to head section
<link rel="canonical" href={`https://yourdomain.com/memorial/${memorial.slug}`} />

// Implement 301 redirect for UUID URLs
if (isUuidFormat(resolvedParams.id) && memorial) {
  redirect(`/memorial/${memorial.slug}`, RedirectType.replace);
}
```

## Phase 5: Migration Strategy

### 5.1 Existing Memorial Slug Generation
**Create migration script:** `scripts/generate-slugs.js`

```javascript
// For existing memorials without slugs:
// 1. Scan all memorials
// 2. Generate unique slugs
// 3. Update records with slug field
```

### 5.2 Backward Compatibility Testing
- Test UUID URLs continue to work
- Test slug URLs work correctly
- Test conflict resolution
- Test special character handling

## Phase 6: SEO and Performance Optimization

### 6.1 Meta Tags Enhancement
```typescript
// Generate better meta tags with slug-based URLs
<meta property="og:url" content={`https://yourdomain.com/memorial/${memorial.slug}`} />
```

### 6.2 Database Performance Optimization
**Future enhancement:** Add Global Secondary Index (GSI) for slug field to improve query performance.

## Implementation Timeline

### Week 1: Database Layer
- [ ] Add slug lookup method to DynamoMemorialsClient
- [ ] Create slug generation utilities
- [ ] Add slug validation logic
- [ ] Write unit tests for slug utilities

### Week 2: Route Handlers
- [ ] Update main memorial page route handler
- [ ] Update memories page route handler
- [ ] Update share page route handler
- [ ] Test dual-format detection

### Week 3: Memorial Creation
- [ ] Update memorial creation form
- [ ] Implement slug generation during creation
- [ ] Add conflict resolution logic
- [ ] Test end-to-end memorial creation

### Week 4: Migration & Polish
- [ ] Create migration script for existing memorials
- [ ] Update internal links throughout application
- [ ] Add canonical URLs and redirects
- [ ] Performance testing and optimization

## Testing Strategy

### Unit Tests
- Slug generation utility functions
- UUID detection logic
- Conflict resolution algorithm
- Database client methods

### Integration Tests
- Memorial creation with slug generation
- Route resolution for both UUID and slug
- Redirect functionality
- Search functionality with slug-based results

### End-to-End Tests
- Complete memorial creation flow
- Sharing functionality with slug URLs
- Backward compatibility with existing UUID URLs
- SEO meta tag generation

## Edge Cases to Handle

### 1. Name Conflicts
- Multiple people with same first/last name
- Resolution: `john-doe`, `john-doe-2`, `john-doe-3`

### 2. Special Characters
- Names with accents: `José María` → `jose-maria`
- Names with apostrophes: `O'Connor` → `oconnor`
- Names with hyphens: `Mary-Jane` → `mary-jane`

### 3. Very Long Names
- Truncate slugs to reasonable length (e.g., 50 characters)
- Ensure uniqueness after truncation

### 4. Empty or Invalid Names
- Fallback to UUID if slug generation fails
- Graceful error handling

## Success Metrics

### User Experience
- ✅ Cleaner, more memorable URLs
- ✅ Better sharing experience
- ✅ Improved SEO ranking potential

### Technical
- ✅ No breaking changes to existing functionality
- ✅ Maintained performance (no additional database calls)
- ✅ Clean, maintainable code structure

### SEO Benefits
- ✅ Descriptive URLs improve search rankings
- ✅ Better social media sharing previews
- ✅ More professional appearance in search results

## Risk Mitigation

### Backward Compatibility
- All existing UUID URLs continue to work
- Gradual migration approach
- Comprehensive testing of existing functionality

### Performance
- Minimal impact on database queries
- Efficient slug generation algorithm
- Consider GSI for future optimization

### User Experience
- Transparent migration for existing users
- Clear error messages for invalid slugs
- Fallback mechanisms for edge cases

## Future Enhancements

### Phase 2 Features
- [ ] Custom slug editing for memorial owners
- [ ] Slug history tracking
- [ ] Advanced conflict resolution with birth dates
- [ ] Analytics on slug usage vs UUID usage

### Performance Optimizations
- [ ] Add DynamoDB GSI for slug field
- [ ] Implement slug caching
- [ ] Optimize slug generation algorithm

This comprehensive plan ensures a smooth transition to slug-based URLs while maintaining all existing functionality and providing a foundation for future enhancements.