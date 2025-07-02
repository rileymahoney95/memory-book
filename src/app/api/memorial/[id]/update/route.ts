import { NextRequest, NextResponse } from 'next/server';
import {
  requireAuthentication,
  createAuthErrorResponse,
  createAuthorizationErrorResponse,
} from '@/lib/auth-utils';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import {
  updateMemorialSchema,
  memorialIdSchema,
  handleValidationError,
  type UpdateMemorialInput,
} from '@/lib/validation/memorial-schemas';
import {
  memorialLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const startTime = Date.now();

  try {
    logApiRequest('PUT', '/api/memorial/[id]/update');

    // Resolve the params promise
    const resolvedParams = await params;

    // Validate memorial ID parameter
    const memorialIdValidation = memorialIdSchema.safeParse({
      id: resolvedParams.id,
    });
    if (!memorialIdValidation.success) {
      logSecurityEvent('invalid_memorial_id', {
        endpoint: '/api/memorial/[id]/update',
        memorialId: resolvedParams.id,
        validationErrors: memorialIdValidation.error.errors.length,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        `/api/memorial/${resolvedParams.id}/update`,
        400,
        duration
      );

      return NextResponse.json(
        {
          error: 'Invalid memorial ID format',
          details: handleValidationError(memorialIdValidation.error).details,
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const memorialId = memorialIdValidation.data.id;

    // Require authentication
    const session = await requireAuthentication();

    memorialLogger.info(
      {
        action: 'memorial_update_request',
        memorialId,
        userId: session.user.id,
      },
      'Memorial update request received'
    );

    // Parse and validate request body
    const body = await request.json();

    // Temporary logging to debug validation issues
    console.log('Memorial update request body:', JSON.stringify(body, null, 2));

    const validationResult = updateMemorialSchema.safeParse(body);

    if (!validationResult.success) {
      // Temporary logging to see validation errors
      console.log(
        'Validation errors:',
        JSON.stringify(validationResult.error.errors, null, 2)
      );

      logSecurityEvent('memorial_update_validation_failed', {
        endpoint: '/api/memorial/[id]/update',
        memorialId,
        userId: session.user.id,
        errorCount: validationResult.error.errors.length,
      });

      const errorResponse = handleValidationError(validationResult.error);
      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        `/api/memorial/${resolvedParams.id}/update`,
        400,
        duration,
        session.user.id
      );

      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validatedData: UpdateMemorialInput = validationResult.data;

    // Get the memorial to verify ownership
    const dynamo = new DynamoMemorialsClient();
    const existingMemorial = await dynamo.getMemorial(memorialId);

    if (!existingMemorial) {
      memorialLogger.warn(
        {
          action: 'memorial_update_not_found',
          memorialId,
          userId: session.user.id,
        },
        'Memorial not found for update'
      );

      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        `/api/memorial/${resolvedParams.id}/update`,
        404,
        duration,
        session.user.id
      );

      return NextResponse.json(
        {
          error: 'Memorial not found',
          message: 'The specified memorial does not exist',
          timestamp: new Date().toISOString(),
        },
        { status: 404 }
      );
    }

    // Verify ownership
    if (existingMemorial.ownerUserId !== session.user.id) {
      logSecurityEvent('memorial_update_unauthorized', {
        endpoint: '/api/memorial/[id]/update',
        memorialId,
        userId: session.user.id,
        actualOwner: existingMemorial.ownerUserId,
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        `/api/memorial/${resolvedParams.id}/update`,
        403,
        duration,
        session.user.id
      );

      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'You do not have permission to update this memorial',
          timestamp: new Date().toISOString(),
        },
        { status: 403 }
      );
    }

    // Filter out undefined values to prevent DynamoDB errors
    const filteredUpdates = Object.fromEntries(
      Object.entries(validatedData).filter(([_, value]) => value !== undefined)
    );

    if (Object.keys(filteredUpdates).length === 0) {
      memorialLogger.warn(
        {
          action: 'memorial_update_no_changes',
          memorialId,
          userId: session.user.id,
        },
        'No valid updates provided'
      );

      const duration = Date.now() - startTime;
      logApiResponse(
        'PUT',
        `/api/memorial/${resolvedParams.id}/update`,
        400,
        duration,
        session.user.id
      );

      return NextResponse.json(
        {
          error: 'No valid updates provided',
          message: 'At least one valid field must be provided for update',
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    // Perform the update
    await dynamo.updateMemorial(memorialId, filteredUpdates);

    memorialLogger.info(
      {
        action: 'memorial_update_success',
        memorialId,
        userId: session.user.id,
        updatedFields: Object.keys(filteredUpdates),
        fieldsCount: Object.keys(filteredUpdates).length,
      },
      `Memorial updated: ${Object.keys(filteredUpdates).join(', ')}`
    );

    const duration = Date.now() - startTime;
    logApiResponse(
      'PUT',
      `/api/memorial/${resolvedParams.id}/update`,
      200,
      duration,
      session.user.id
    );

    return NextResponse.json(
      {
        message: 'Memorial updated successfully',
        updatedFields: Object.keys(filteredUpdates),
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Handle authentication errors
    if (error instanceof Error && error.message === 'Authentication required') {
      logApiResponse('PUT', '/api/memorial/[id]/update', 401, duration);
      return createAuthErrorResponse();
    }

    // Log detailed error for debugging
    logError(error as Error, {
      endpoint: '/api/memorial/[id]/update',
      memorialId: '[unknown]', // Can't access resolvedParams here
      action: 'memorial_update_failed',
    });

    memorialLogger.error(
      {
        action: 'memorial_update_error',
        memorialId: '[unknown]', // Can't access resolvedParams here
        err: error,
      },
      'Memorial update failed with error'
    );

    logApiResponse('PUT', '/api/memorial/[id]/update', 500, duration);

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to update memorial. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
