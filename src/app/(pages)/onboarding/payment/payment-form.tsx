'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { loadStripe } from '@stripe/stripe-js';

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!
);

const PLANS = [
  {
    id: 'basic',
    name: 'Basic',
    price: 49,
    features: ['Up to 100 photos', 'Basic memorial page', 'Email support'],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 99,
    features: ['Unlimited photos', 'Custom domain', 'Priority support'],
  },
];

interface PaymentFormProps {
  userId: string;
  memorialId: string;
}

export default function PaymentForm({ userId, memorialId }: PaymentFormProps) {
  const router = useRouter();
  const [selectedPlan, setSelectedPlan] = useState(PLANS[0]);
  const [isLoading, setIsLoading] = useState(false);

  const handleCheckout = async () => {
    setIsLoading(true);

    try {
      const response = await fetch('/api/payment/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlan.id,
          userId,
          memorialId,
        }),
      });

      const { sessionId } = await response.json();
      const stripe = await stripePromise;

      if (!stripe) throw new Error('Stripe failed to load');

      const { error } = await stripe.redirectToCheckout({ sessionId });
      if (error) throw error;
    } catch (error) {
      console.error('Payment error:', error);
      // Add error handling UI here
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className='space-y-6'>
      <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
        {PLANS.map((plan) => (
          <div
            key={plan.id}
            className={`border rounded-lg p-6 cursor-pointer ${
              selectedPlan.id === plan.id ? 'border-blue-600 bg-blue-50' : ''
            }`}
            onClick={() => setSelectedPlan(plan)}
          >
            <h3 className='text-xl font-semibold mb-2'>{plan.name}</h3>
            <p className='text-2xl font-bold mb-4'>${plan.price}</p>
            <ul className='space-y-2'>
              {plan.features.map((feature, index) => (
                <li key={index} className='flex items-center'>
                  <span className='mr-2'>✓</span>
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <button
        onClick={handleCheckout}
        disabled={isLoading}
        className='w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50'
      >
        {isLoading
          ? 'Processing...'
          : `Continue with ${selectedPlan.name} Plan`}
      </button>
    </div>
  );
}
