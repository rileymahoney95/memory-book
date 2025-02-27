import { NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const PLAN_PRICES = {
  basic: 'price_XXXXX', // Replace with your Stripe price IDs
  premium: 'price_YYYYY',
};

export async function POST(request: Request) {
  try {
    const { planId, userId, memorialId } = await request.json();

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price: PLAN_PRICES[planId as keyof typeof PLAN_PRICES],
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${process.env.NEXT_PUBLIC_BASE_URL}/memorial/${memorialId}?success=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL}/onboarding/payment?memorialId=${memorialId}`,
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
