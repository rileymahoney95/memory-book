import { NextRequest, NextResponse } from 'next/server';
import { requireAuthentication } from '@/lib/auth-utils-server';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { DynamoMediaClient } from '@/lib/dynamo/media-client';
import { checkMemorialAccess } from '@/lib/permissions/memorial-access';
import { z } from 'zod';

// Schema for text memory creation
const textMemorySchema = z.object({
  memorialId: z.string().uuid('Invalid memorial ID'),
  textContent: z.string()
    .min(1, 'Text content is required')
    .max(50000, 'Text content must be 50,000 characters or less'),
  caption: z.string().max(500, 'Caption must be 500 characters or less').optional(),
  contributorFirstName: z.string().max(50, 'First name must be 50 characters or less').optional(),
  contributorLastName: z.string().max(50, 'Last name must be 50 characters or less').optional(),
  contributorRelationship: z.string().max(100, 'Relationship must be 100 characters or less').optional(),
});

export async function POST(request: NextRequest) {
  console.log('Text memory upload API called');
  
  try {
    // Verify authentication
    const session = await requireAuthentication();
    console.log('Authentication successful, user ID:', session.user.id);
    
    // Parse and validate request body
    const body = await request.json();
    console.log('Request body received:', {
      memorialId: body.memorialId,
      textContentLength: body.textContent?.length || 0,
      textContentPreview: body.textContent?.substring(0, 100) + '...',
      caption: body.caption,
      contributorFirstName: body.contributorFirstName,
      contributorLastName: body.contributorLastName,
      contributorRelationship: body.contributorRelationship,
    });
    
    const validatedData = textMemorySchema.parse(body);
    console.log('Validation successful, validated data:', {
      memorialId: validatedData.memorialId,
      textContentLength: validatedData.textContent?.length || 0,
      hasTextContent: !!validatedData.textContent,
    });

    // Initialize clients
    const memorialsClient = new DynamoMemorialsClient();
    const mediaClient = new DynamoMediaClient();

    // Verify memorial exists and user has contributor access
    const memorialAccess = await checkMemorialAccess(
      validatedData.memorialId, 
      session, 
      'contributor'
    );
    
    if (!memorialAccess.hasAccess || !memorialAccess.memorial) {
      return NextResponse.json(
        { error: 'Memorial not found or access denied' },
        { status: memorialAccess.memorial ? 403 : 404 }
      );
    }

    // Create text memory using the new DynamoDB-primary method
    console.log('About to call createTextMemory with data:', {
      memorialId: validatedData.memorialId,
      userId: session.user.id,
      textContentLength: validatedData.textContent?.length || 0,
      hasTextContent: !!validatedData.textContent,
    });
    
    const textMemory = await mediaClient.createTextMemory({
      memorialId: validatedData.memorialId,
      userId: session.user.id,
      textContent: validatedData.textContent,
      caption: validatedData.caption,
      contributorFirstName: validatedData.contributorFirstName,
      contributorLastName: validatedData.contributorLastName,
      contributorRelationship: validatedData.contributorRelationship,
    });

    console.log('Text memory creation successful, returned record:', {
      uuid: textMemory.uuid,
      memorialId: textMemory.memorialId,
      mediaType: textMemory.mediaType,
      hasTextContent: !!textMemory.textContent,
      textContentLength: textMemory.textContent?.length || 0,
    });

    return NextResponse.json({
      success: true,
      data: {
        uuid: textMemory.uuid,
        memorialId: textMemory.memorialId,
        mediaType: textMemory.mediaType,
        textContent: textMemory.textContent,
        caption: textMemory.caption,
        contributorFirstName: textMemory.contributorFirstName,
        contributorLastName: textMemory.contributorLastName,
        contributorRelationship: textMemory.contributorRelationship,
        createdAt: textMemory.createdAt,
        characterCount: textMemory.textContent?.length || 0,
        wordCount: textMemory.textContent ? 
          textMemory.textContent.split(/\s+/).filter(word => word.length > 0).length : 0,
      },
      message: 'Text memory created successfully',
    });

  } catch (error) {
    console.error('Error creating text memory:', error);

    // Handle validation errors
    if (error instanceof z.ZodError) {
      const firstError = error.errors[0];
      return NextResponse.json(
        { 
          error: 'Validation error', 
          message: firstError.message,
          field: firstError.path.join('.'),
        },
        { status: 400 }
      );
    }

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    // Handle text content length errors
    if (error instanceof Error && error.message.includes('50,000 characters')) {
      return NextResponse.json(
        { error: 'Content too long', message: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to create text memory' },
      { status: 500 }
    );
  }
}