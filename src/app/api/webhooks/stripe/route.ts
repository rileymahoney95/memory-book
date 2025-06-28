import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { MemorialStatus } from '@/app/constants/memorial.constants';
import { MemorialVisibility } from '@/app/constants/memorial.constants';
import {
  apiLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

// Initialize Stripe with the secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
});

// Webhook secret from Stripe dashboard
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

export async function POST(request: Request) {
  const startTime = Date.now();

  try {
    logApiRequest('POST', '/api/webhooks/stripe');

    const payload = await request.text();
    const signature = request.headers.get('stripe-signature') || '';

    apiLogger.info(
      {
        action: 'stripe_webhook_received',
        hasPayload: !!payload,
        hasSignature: !!signature,
        payloadLength: payload.length,
      },
      'Stripe webhook request received'
    );

    let event;

    try {
      event = stripe.webhooks.constructEvent(
        payload,
        signature,
        endpointSecret
      );
    } catch (err: unknown) {
      const error = err as Error;

      logSecurityEvent('stripe_webhook_signature_verification_failed', {
        endpoint: '/api/webhooks/stripe',
        errorMessage: error.message,
        hasPayload: !!payload,
        hasSignature: !!signature,
      });

      const duration = Date.now() - startTime;
      logApiResponse('POST', '/api/webhooks/stripe', 400, duration);

      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    apiLogger.info(
      {
        action: 'stripe_webhook_event_verified',
        eventType: event.type,
        eventId: event.id,
        livemode: event.livemode,
      },
      'Stripe webhook event verified successfully'
    );

    // Handle the event
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;

      apiLogger.info(
        {
          action: 'stripe_checkout_session_completed',
          sessionId: session.id,
          memorialId: session.metadata?.memorialId,
          userId: session.metadata?.userId,
          planId: session.metadata?.planId,
          amount: session.amount_total,
          currency: session.currency,
        },
        'Processing checkout session completed event'
      );

      if (session.metadata?.memorialId) {
        const memorialsClient = new DynamoMemorialsClient();

        try {
          // Get the current memorial
          const memorial = await memorialsClient.getMemorial(
            session.metadata.memorialId
          );

          if (!memorial) {
            logError(new Error('Memorial not found'), {
              endpoint: '/api/webhooks/stripe',
              action: 'memorial_not_found',
              memorialId: session.metadata.memorialId,
              sessionId: session.id,
            });

            const duration = Date.now() - startTime;
            logApiResponse('POST', '/api/webhooks/stripe', 404, duration);

            return NextResponse.json(
              { error: 'Memorial not found' },
              { status: 404 }
            );
          }

          apiLogger.info(
            {
              action: 'memorial_found_for_payment',
              memorialId: session.metadata.memorialId,
              memorialStatus: memorial.status,
              memorialVisibility: memorial.visibility,
              ownerUserId: memorial.ownerUserId,
            },
            'Found memorial for payment processing'
          );

          // Prepare payment info
          const paymentInfo = {
            paymentId: session.id,
            paymentAmount: session.amount_total,
            paymentDate: new Date().toISOString(),
            paymentStatus: 'paid' as const,
            planId: session.metadata.planId,
          };

          apiLogger.info(
            {
              action: 'memorial_payment_update_start',
              memorialId: session.metadata.memorialId,
              paymentAmount: session.amount_total,
              planId: session.metadata.planId,
              paymentInfo,
            },
            'Updating memorial with payment information'
          );

          // Update the memorial with only the fields we want to change
          const updateData = {
            visibility: MemorialVisibility.PUBLIC,
            status: MemorialStatus.ACTIVE,
            paymentInfo,
          };

          await memorialsClient.updateMemorial(
            session.metadata.memorialId,
            updateData
          );

          apiLogger.info(
            {
              action: 'memorial_payment_update_success',
              memorialId: session.metadata.memorialId,
              sessionId: session.id,
              newStatus: MemorialStatus.ACTIVE,
              newVisibility: MemorialVisibility.PUBLIC,
            },
            'Memorial updated successfully after payment'
          );
        } catch (error) {
          logError(error as Error, {
            endpoint: '/api/webhooks/stripe',
            action: 'memorial_update_after_payment_failed',
            memorialId: session.metadata?.memorialId,
            sessionId: session.id,
          });

          apiLogger.error(
            {
              action: 'memorial_payment_update_error',
              memorialId: session.metadata?.memorialId,
              sessionId: session.id,
              err: error,
            },
            'Failed to update memorial after payment'
          );

          const duration = Date.now() - startTime;
          logApiResponse('POST', '/api/webhooks/stripe', 500, duration);

          return NextResponse.json(
            { error: 'Failed to update memorial' },
            { status: 500 }
          );
        }
      } else {
        logSecurityEvent('stripe_webhook_missing_memorial_id', {
          endpoint: '/api/webhooks/stripe',
          sessionId: session.id,
          hasMetadata: !!session.metadata,
          metadataKeys: session.metadata ? Object.keys(session.metadata) : [],
        });

        apiLogger.warn(
          {
            action: 'checkout_session_missing_memorial_id',
            sessionId: session.id,
            hasMetadata: !!session.metadata,
          },
          'Received checkout session completed event without memorial ID'
        );
      }
    } else {
      apiLogger.info(
        {
          action: 'stripe_webhook_event_ignored',
          eventType: event.type,
          eventId: event.id,
        },
        'Stripe webhook event received but not handled'
      );
    }

    const duration = Date.now() - startTime;
    logApiResponse('POST', '/api/webhooks/stripe', 200, duration);

    return NextResponse.json({ received: true });
  } catch (error) {
    const duration = Date.now() - startTime;

    logError(error as Error, {
      endpoint: '/api/webhooks/stripe',
      action: 'stripe_webhook_processing_failed',
    });

    apiLogger.error(
      {
        action: 'stripe_webhook_error',
        err: error,
      },
      'Stripe webhook processing failed with error'
    );

    logApiResponse('POST', '/api/webhooks/stripe', 500, duration);

    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
