import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import {
  apiLogger,
  logApiRequest,
  logApiResponse,
  logError,
  logSecurityEvent,
} from '@/lib/logger';
// import paypal from '@paypal/checkout-server-sdk';

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-01-27.acacia',
});

// 2) PayPal environment setup (Sandbox by default). Switch to LiveEnvironment for production.
// const payPalEnv = new paypal.core.SandboxEnvironment(
//   process.env.PAYPAL_CLIENT_ID || '',
//   process.env.PAYPAL_CLIENT_SECRET || ''
// );
// const payPalClient = new paypal.core.PayPalHttpClient(payPalEnv);

interface PaymentRequestBody {
  provider: 'stripe' | 'paypal';
  amount: number;
  currency: string;
  description?: string;
}

/**
 * POST /api/pay
 * Example JSON body:
 * {
 *   "provider": "stripe",
 *   "amount": 50,
 *   "currency": "USD",
 *   "description": "Memorial Service Purchase"
 * }
 *
 * Returns JSON:
 * {
 *   "provider": "stripe",
 *   "redirectUrl": "<CHECKOUT_URL>",
 *   "sessionId": "<SESSION_ID>" // or "orderId" for PayPal
 * }
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    logApiRequest('POST', '/api/pay');

    const body = (await request.json()) as PaymentRequestBody;

    const provider = body.provider?.toLowerCase() || 'stripe';
    const amount = body.amount;
    const currency = body.currency?.toUpperCase() || 'USD';
    const description = body.description || 'Payment';

    apiLogger.info(
      {
        action: 'payment_request',
        provider,
        amount,
        currency,
        description,
      },
      'Payment processing request received'
    );

    // Simple validation
    if (!amount || amount <= 0) {
      logSecurityEvent('invalid_payment_amount', {
        endpoint: '/api/pay',
        provider,
        amount,
        currency,
      });

      const duration = Date.now() - startTime;
      logApiResponse('POST', '/api/pay', 400, duration);

      return NextResponse.json(
        {
          error: 'Invalid or missing amount.',
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    let paymentResult;

    switch (provider) {
      case 'stripe':
        paymentResult = await createStripeSession(
          amount,
          currency,
          description
        );
        break;
      // case 'paypal':
      //   paymentResult = await createPayPalOrder(amount, currency, description);
      //   break;
      default:
        logSecurityEvent('unsupported_payment_provider', {
          endpoint: '/api/pay',
          provider,
          amount,
          currency,
        });

        const duration = Date.now() - startTime;
        logApiResponse('POST', '/api/pay', 400, duration);

        return NextResponse.json(
          {
            error: `Unsupported provider: ${provider}`,
            timestamp: new Date().toISOString(),
          },
          { status: 400 }
        );
    }

    apiLogger.info(
      {
        action: 'payment_session_created',
        provider,
        sessionId: paymentResult.sessionId,
        amount,
        currency,
      },
      'Payment session created successfully'
    );

    const duration = Date.now() - startTime;
    logApiResponse('POST', '/api/pay', 200, duration);

    return NextResponse.json(
      {
        ...paymentResult,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const duration = Date.now() - startTime;

    logError(error as Error, {
      endpoint: '/api/pay',
      action: 'payment_processing_failed',
    });

    apiLogger.error(
      {
        action: 'payment_error',
        err: error,
      },
      'Payment processing failed with error'
    );

    logApiResponse('POST', '/api/pay', 500, duration);

    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Payment processing failed. Please try again.',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

async function createStripeSession(
  amount: number,
  currency: string,
  description: string
) {
  apiLogger.info(
    {
      action: 'stripe_session_create_start',
      amount,
      currency,
      description,
    },
    'Creating Stripe checkout session'
  );

  // Convert to smallest currency unit (e.g., cents)
  const unitAmount = Math.round(amount * 100);

  // Create the checkout session
  const session = await stripeClient.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: [
      {
        price_data: {
          currency,
          product_data: { name: description },
          unit_amount: unitAmount,
        },
        quantity: 1,
      },
    ],
    mode: 'payment',
    success_url:
      'https://yourdomain.com/success?session_id={CHECKOUT_SESSION_ID}',
    cancel_url: 'https://yourdomain.com/cancel',
    // TODO add idempotency key
  });

  apiLogger.info(
    {
      action: 'stripe_session_created',
      sessionId: session.id,
      amount: unitAmount,
      currency,
    },
    'Stripe checkout session created successfully'
  );

  return {
    provider: 'stripe',
    sessionId: session.id,
    redirectUrl: session.url,
  };
}

// async function createPayPalOrder(
//   amount: number,
//   currency: string,
//   description: string
// ) {
//   const request = new paypal.orders.OrdersCreateRequest();
//   request.prefer('return=representation');
//   request.requestBody({
//     intent: 'CAPTURE',
//     purchase_units: [
//       {
//         amount: {
//           currency_code: currency,
//           value: amount.toString(),
//         },
//         description,
//       },
//     ],
//     application_context: {
//       return_url: 'https://yourdomain.com/success',
//       cancel_url: 'https://yourdomain.com/cancel',
//     },
//   });

//   const order = await payPalClient.execute(request);

//   // Find the 'approve' link
//   const approveLink = order.result.links?.find(
//     (link) => link.rel === 'approve'
//   );
//   if (!approveLink) {
//     throw new Error('No approval link returned by PayPal.');
//   }

//   return {
//     provider: 'paypal',
//     orderId: order.result.id,
//     redirectUrl: approveLink.href,
//   };
// }
