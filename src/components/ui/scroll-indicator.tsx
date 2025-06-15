'use client';

import { useState, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';

export default function ScrollIndicator() {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      // Hide indicator when scrolled more than 100px from top
      setIsVisible(scrollPosition < 100);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div
      className={`absolute bottom-8 left-1/2 transform -translate-x-1/2 transition-opacity duration-300 ${
        isVisible ? 'opacity-100 animate-bounce' : 'opacity-0'
      }`}
    >
      <div className='flex flex-col items-center text-amber-600'>
        <span className='text-md font-medium mb-2'>Scroll to explore</span>
        <ChevronRight className='h-5 w-5 rotate-90' />
      </div>
    </div>
  );
}
