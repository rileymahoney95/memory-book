'use client';

import { useState } from 'react';
import { X } from 'lucide-react';

interface PaymentSuccessBannerProps {
  show: boolean;
}

export function PaymentSuccessBanner({ show }: PaymentSuccessBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (!show || dismissed) {
    return null;
  }

  return (
    <div className='bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-6 relative'>
      <button
        onClick={() => setDismissed(true)}
        className='absolute top-2 right-2 text-green-700 hover:text-green-900 transition-colors'
        aria-label='Dismiss payment success message'
      >
        <X size={20} />
      </button>
      <p className='font-bold'>Thank you for your payment!</p>
      <p>Your memorial page is now active.</p>
    </div>
  );
}