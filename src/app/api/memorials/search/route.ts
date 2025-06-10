import { NextRequest, NextResponse } from 'next/server';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import {
  searchMemorialSchema,
  handleValidationError,
  type SearchMemorialInput,
} from '@/lib/validation/memorial-schemas';
import {
  memorialLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

export async function GET(request: NextRequest) {
  const startTime = Date.now();

  try {
    logApiRequest('GET', '/api/memorials/search');

    // Parse search parameters from URL
    const { searchParams } = new URL(request.url);
    const firstName = searchParams.get('firstName') || undefined;
    const lastName = searchParams.get('lastName') || undefined;
    const limit = searchParams.get('limit') || undefined;

    // Create validation input
    const searchInput = {
      firstName,
      lastName,
      limit,
    };

    // Validate search parameters
    const validationResult = searchMemorialSchema.safeParse(searchInput);

    if (!validationResult.success) {
      logSecurityEvent('memorial_search_validation_failed', {
        endpoint: '/api/memorials/search',
        searchParams: searchInput,
        errorCount: validationResult.error.errors.length,
      });

      const errorResponse = handleValidationError(validationResult.error);
      const duration = Date.now() - startTime;
      logApiResponse('GET', '/api/memorials/search', 400, duration);

      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validatedData: SearchMemorialInput = validationResult.data;

    memorialLogger.info(
      {
        action: 'memorial_search_request',
        hasFirstName: !!validatedData.firstName,
        hasLastName: !!validatedData.lastName,
        limit: validatedData.limit,
      },
      'Memorial search request received'
    );

    // Perform the search
    const dynamo = new DynamoMemorialsClient();
    const memorials = await dynamo.searchMemorials(
      validatedData.firstName || '',
      validatedData.lastName || ''
    );

    memorialLogger.info(
      {
        action: 'memorial_search_success',
        resultCount: memorials.length,
        searchCriteria: {
          firstName: validatedData.firstName,
          lastName: validatedData.lastName,
        },
        limit: validatedData.limit,
      },
      `Memorial search completed: ${memorials.length} results found`
    );

    const duration = Date.now() - startTime;
    logApiResponse('GET', '/api/memorials/search', 200, duration);

    return NextResponse.json(
      {
        memorials,
        count: memorials.length,
        searchCriteria: {
          firstName: validatedData.firstName,
          lastName: validatedData.lastName,
        },
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    // Log detailed error for debugging
    logError(error as Error, {
      endpoint: '/api/memorials/search',
      action: 'memorial_search_failed',
      url: request.url,
    });

    memorialLogger.error(
      {
        action: 'memorial_search_error',
        url: request.url,
        err: error,
      },
      'Memorial search failed with error'
    );

    logApiResponse('GET', '/api/memorials/search', 500, duration);

    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Search request failed. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
