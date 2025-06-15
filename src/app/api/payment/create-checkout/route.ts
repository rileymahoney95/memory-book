import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import {
  apiLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
});

// Update these with your actual Stripe price IDs from your dashboard
const PLAN_PRICES = {
  basic: process.env.STRIPE_PRICE_BASIC || '',
  premium: process.env.STRIPE_PRICE_PREMIUM || '',
};

export async function POST(request: Request) {
  const startTime = Date.now();

  try {
    logApiRequest('POST', '/api/payment/create-checkout');

    const { planId, userId, memorialId } = await request.json();

    apiLogger.info(
      {
        action: 'stripe_checkout_request',
        planId,
        userId,
        memorialId,
      },
      'Stripe checkout session creation requested'
    );

    // Validate that we have a valid price ID
    const priceId = PLAN_PRICES[planId as keyof typeof PLAN_PRICES];
    if (!priceId) {
      logSecurityEvent('invalid_plan_id', {
        endpoint: '/api/payment/create-checkout',
        planId,
        userId,
        memorialId,
        availablePlans: Object.keys(PLAN_PRICES),
      });

      const duration = Date.now() - startTime;
      logApiResponse(
        'POST',
        '/api/payment/create-checkout',
        400,
        duration,
        userId
      );

      return NextResponse.json(
        {
          error: `Invalid plan ID: ${planId}`,
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${
        process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
      }/memorial/${memorialId}?success=true`,
      cancel_url: `${
        process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
      }/onboarding/payment?memorialId=${memorialId}`,
      metadata: {
        userId,
        memorialId,
        planId,
      },
    });

    apiLogger.info(
      {
        action: 'stripe_checkout_session_created',
        sessionId: session.id,
        planId,
        userId,
        memorialId,
        amount: session.amount_total,
        currency: session.currency,
      },
      'Stripe checkout session created successfully'
    );

    const duration = Date.now() - startTime;
    logApiResponse(
      'POST',
      '/api/payment/create-checkout',
      200,
      duration,
      userId
    );

    return NextResponse.json({
      sessionId: session.id,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const duration = Date.now() - startTime;

    logError(error as Error, {
      endpoint: '/api/payment/create-checkout',
      action: 'stripe_checkout_creation_failed',
    });

    apiLogger.error(
      {
        action: 'stripe_checkout_error',
        err: error,
      },
      'Stripe checkout session creation failed'
    );

    logApiResponse('POST', '/api/payment/create-checkout', 500, duration);

    return NextResponse.json(
      {
        error: 'Failed to create checkout session',
        message: 'Unable to process payment request. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
