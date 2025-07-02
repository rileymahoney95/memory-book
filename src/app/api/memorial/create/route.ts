import { NextResponse } from 'next/server';
import {
  requireAuthentication,
  createAuthErrorResponse,
} from '@/lib/auth-utils';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import {
  createMemorialSchema,
  handleValidationError,
  type CreateMemorialInput,
} from '@/lib/validation/memorial-schemas';
import { MemorialStatus } from '@/app/constants/memorial.constants';
import {
  memorialLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

export async function POST(request: Request) {
  const startTime = Date.now();

  try {
    // Log incoming request
    logApiRequest('POST', '/api/memorial/create');

    // Use standardized authentication
    const session = await requireAuthentication();

    // Log successful authentication with user context
    memorialLogger.info(
      {
        action: 'auth_success',
        userId: session.user.id,
      },
      'User authenticated for memorial creation'
    );

    // Parse and validate request body
    const rawBody = await request.json();

    // Validate input using Zod schema
    const validationResult = createMemorialSchema.safeParse(rawBody);

    if (!validationResult.success) {
      // Log validation failure (security event)
      logSecurityEvent('validation_failure', {
        endpoint: '/api/memorial/create',
        userId: session.user.id,
        errorCount: validationResult.error.errors.length,
      });

      const errorResponse = handleValidationError(validationResult.error);
      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/memorial/create',
        400,
        duration,
        session.user.id
      );
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validatedData: CreateMemorialInput = validationResult.data;

    // Generate unique memorial ID and slug if not provided
    const memorialId = crypto.randomUUID();
    const slug =
      validatedData.slug ||
      `${validatedData.firstName.toLowerCase()}-${validatedData.lastName.toLowerCase()}`
        .replace(/[^\w\-]/g, '-')
        .replace(/--+/g, '-')
        .trim();

    // Ensure the authenticated user matches the owner
    if (validatedData.ownerUserId !== session.user.id) {
      // Log authorization violation (security event)
      logSecurityEvent('authorization_violation', {
        endpoint: '/api/memorial/create',
        userId: session.user.id,
        attemptedOwnerUserId: validatedData.ownerUserId,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/memorial/create',
        403,
        duration,
        session.user.id
      );
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'You can only create memorials for yourself',
          timestamp: new Date().toISOString(),
        },
        { status: 403 }
      );
    }

    // Create memorial record with validated and sanitized data
    const memorial = {
      memorialId,
      firstName: validatedData.firstName,
      middleName: validatedData.middleName,
      lastName: validatedData.lastName,
      nickname: validatedData.nickname,
      dateOfBirth: validatedData.dateOfBirth,
      dateOfDeath: validatedData.dateOfDeath,
      shortBio: validatedData.shortBio,
      ownerUserId: validatedData.ownerUserId,
      slug,
      status: MemorialStatus.ACTIVE,
      visibility: validatedData.visibility,
      memorialType: validatedData.memorialType,
      createdAt: new Date().toISOString(),
      // Initialize optional fields
      serviceDate: undefined,
      location: undefined,
      serviceUrl: undefined,
      obituary: undefined,
      serviceCaption: undefined,
      memorialPhoto: undefined,
      memorialPhotoKey: undefined,
      coverPhotos: undefined,
      coverPhotoKeys: undefined,
      paymentInfo: undefined,
    };

    // Save to database
    const dynamo = new DynamoMemorialsClient();
    await dynamo.createMemorial(memorial);

    // Log successful memorial creation
    memorialLogger.info(
      {
        action: 'memorial_created',
        memorialId,
        userId: session.user.id,
        memorial: memorial, // Uses custom serializer to log safe fields only
      },
      `Memorial created successfully: ${memorial.firstName} ${memorial.lastName}`
    );

    // Return success response with sanitized data
    const duration = Date.now() - startTime;
    logApiResponse(
      'POST',
      '/api/memorial/create',
      201,
      duration,
      session.user.id
    );

    return NextResponse.json(
      {
        memorialId,
        slug,
        message: 'Memorial created successfully',
        timestamp: new Date().toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse('POST', '/api/memorial/create', 401, duration);
      return createAuthErrorResponse();
    }

    // Log error with context (uses error serializer to safely log error details)
    logError(error as Error, {
      endpoint: '/api/memorial/create',
      action: 'memorial_creation_failed',
    });

    logApiResponse('POST', '/api/memorial/create', 500, duration);

    // Return generic error to client
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to create memorial. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
