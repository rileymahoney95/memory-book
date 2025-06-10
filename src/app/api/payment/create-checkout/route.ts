import { NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-01-27.acacia',
});

// Update these with your actual Stripe price IDs from your dashboard
const PLAN_PRICES = {
  basic: process.env.STRIPE_PRICE_BASIC || '',
  premium: process.env.STRIPE_PRICE_PREMIUM || '',
};

export async function POST(request: Request) {
  try {
    const { planId, userId, memorialId } = await request.json();

    // Validate that we have a valid price ID
    const priceId = PLAN_PRICES[planId as keyof typeof PLAN_PRICES];
    if (!priceId) {
      return NextResponse.json(
        { error: `Invalid plan ID: ${planId}` },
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

    return NextResponse.json({ sessionId: session.id });
  } catch (error) {
    console.error('Stripe error:', error);
    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
