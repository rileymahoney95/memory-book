'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface PaymentStatusCheckerProps {
  memorialId: string;
  paymentSuccessful: boolean;
  hasPaymentInfo: boolean;
}

export function PaymentStatusChecker({
  memorialId,
  paymentSuccessful,
  hasPaymentInfo,
}: PaymentStatusCheckerProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const router = useRouter();

  useEffect(() => {
    // Only check if payment was successful but payment info isn't updated yet
    if (paymentSuccessful && !hasPaymentInfo) {
      setIsChecking(true);

      // Start a countdown and refresh the page after a delay
      const startCountdown = (seconds: number) => {
        setCountdown(seconds);

        const interval = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(interval);
              router.refresh();
              return 0;
            }
            return prev - 1;
          });
        }, 1000);

        return interval;
      };

      // Start with a 5-second countdown
      const interval = startCountdown(5);

      // Cleanup on unmount
      return () => clearInterval(interval);
    }
  }, [memorialId, paymentSuccessful, hasPaymentInfo, router]);

  if (isChecking && paymentSuccessful && !hasPaymentInfo) {
    return (
      <div className='bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded mb-6'>
        <p className='font-bold'>Processing your payment...</p>
        <p>
          We&apos;re confirming your payment details. This page will refresh in{' '}
          <span className='font-semibold'>{countdown}</span> seconds.
        </p>
      </div>
    );
  }

  return null;
}
