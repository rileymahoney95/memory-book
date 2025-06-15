'use client';

import { useRouter } from 'next/navigation';
import { Button } from '../ui/button';

interface CTAButtonProps {
  className?: string;
  buttonText: string;
  size?: 'sm' | 'lg' | 'default' | 'icon' | null | undefined;
}

export default function CTAButton({
  buttonText,
  size = 'lg',
  className,
}: CTAButtonProps) {
  const router = useRouter();

  const handleClick = () => {
    router.push('/auth/signup');
  };

  return (
    <Button
      size={size}
      className={`bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 ${className}`}
      onClick={handleClick}
    >
      {buttonText}
    </Button>
  );
}
