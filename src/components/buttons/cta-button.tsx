'use client';

import { useRouter } from 'next/navigation';

export default function CTAButton() {
  const router = useRouter();

  const handleClick = () => {
    router.push('/signup');
  };

  return (
    <button
      className='bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors'
      onClick={handleClick}
    >
      Get Started
    </button>
  );
}
