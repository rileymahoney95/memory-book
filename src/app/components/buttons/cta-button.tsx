'use client';

export default function CTAButton() {
  const handleClick = async () => {
    try {
      const body = {
        provider: 'stripe',
        amount: 50,
        currency: 'USD',
      };
      const response = await fetch('/api/pay', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        throw new Error(`Failed to create payment: ${response.statusText}`);
      }
      const data = await response.json();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else if (data.error) {
        console.error('Payment error:', data.error);
      }
    } catch (error) {
      console.error('Error creating payment:', error);
    }
  };

  return (
    <button
      className='bg-blue-600 text-white px-6 py-2 rounded-lg'
      onClick={handleClick}
    >
      Get started
    </button>
  );
}
