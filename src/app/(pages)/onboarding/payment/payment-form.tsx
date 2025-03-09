'use client';

import { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';

// Store the stripe promise outside component to avoid recreation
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
  const [selectedPlan, setSelectedPlan] = useState(PLANS[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleCheckout = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      console.log('Fetching checkout session...');
      const response = await fetch('/api/payment/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlan.id,
          userId,
          memorialId,
        }),
      });

      const data = await response.json();
      console.log('Response data:', data);

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create checkout session');
      }

      const { sessionId } = data;
      console.log('Session ID:', sessionId);

      const stripe = await stripePromise;
      console.log('Stripe loaded:', !!stripe);

      if (!stripe) {
        throw new Error('Stripe failed to load. Check your publishable key.');
      }

      console.log('Redirecting to checkout...');
      // Use window.location for fallback redirect if redirectToCheckout fails
      const { error } = await stripe.redirectToCheckout({ sessionId });

      if (error) {
        console.error('Stripe redirect error:', error);
        throw error;
      }
    } catch (error) {
      console.error('Payment error:', error);
      setErrorMessage(
        error instanceof Error ? error.message : 'An unknown error occurred'
      );

      // Display the error to the user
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

      {errorMessage && (
        <div className='p-4 mb-4 text-sm text-red-700 bg-red-100 rounded-lg'>
          Error: {errorMessage}
        </div>
      )}

      <button
        onClick={handleCheckout}
        disabled={isLoading}
        className='w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50'
      >
        {isLoading
          ? 'Processing...'
          : `Continue with ${selectedPlan.name} Plan`}
      </button>

      <div className='text-xs text-gray-500 mt-4'>
        Payment secured by Stripe. Your publishable key:{' '}
        {process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.substring(0, 12)}...
      </div>
    </div>
  );
}
