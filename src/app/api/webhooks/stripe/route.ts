import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { DynamoMemorialsClient } from '@/lib/dynamo/memorials-client';
import { MemorialStatus } from '@/app/constants/memorial.constants';
import { MemorialVisibility } from '@/app/constants/memorial.constants';

// Initialize Stripe with the secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-01-27.acacia',
});

// Webhook secret from Stripe dashboard
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

export async function POST(request: Request) {
  const payload = await request.text();
  const signature = request.headers.get('stripe-signature') || '';

  let event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, endpointSecret);
  } catch (err: unknown) {
    const error = err as Error;
    console.error(`Webhook signature verification failed: ${error.message}`);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  // Handle the event
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    console.log(
      'Received checkout.session.completed event:',
      JSON.stringify(session, null, 2)
    );

    if (session.metadata?.memorialId) {
      const memorialsClient = new DynamoMemorialsClient();

      try {
        // Get the current memorial
        const memorial = await memorialsClient.getMemorial(
          session.metadata.memorialId
        );

        if (!memorial) {
          console.error(`Memorial not found: ${session.metadata.memorialId}`);
          return NextResponse.json(
            { error: 'Memorial not found' },
            { status: 404 }
          );
        }

        console.log(
          'Current memorial state:',
          JSON.stringify(memorial, null, 2)
        );

        // Prepare payment info
        const paymentInfo = {
          paymentId: session.id,
          paymentAmount: session.amount_total,
          paymentDate: new Date().toISOString(),
          paymentStatus: 'paid' as const,
          planId: session.metadata.planId,
        };

        console.log(
          'Updating memorial with payment info:',
          JSON.stringify(paymentInfo, null, 2)
        );

        // Update the memorial with only the fields we want to change
        const updateData = {
          visibility: MemorialVisibility.PUBLIC,
          status: MemorialStatus.ACTIVE,
          paymentInfo,
        };

        console.log(
          'Update data being sent:',
          JSON.stringify(updateData, null, 2)
        );

        await memorialsClient.updateMemorial(
          session.metadata.memorialId,
          updateData
        );

        console.log(`Updated memorial status: ${session.metadata.memorialId}`);
      } catch (error) {
        console.error('Error updating memorial after payment:', error);
        // Log more details about the error
        if (error instanceof Error) {
          console.error('Error message:', error.message);
          console.error('Error stack:', error.stack);
        }
        return NextResponse.json(
          { error: 'Failed to update memorial' },
          { status: 500 }
        );
      }
    } else {
      console.warn(
        'Received checkout.session.completed event without memorialId in metadata'
      );
    }
  }

  return NextResponse.json({ received: true });
}
