'use client';

import { Session } from 'next-auth';
import Link from 'next/link';
import AuthButtons from './auth-buttons';
import { useState } from 'react';
import { Menu, X, Heart } from 'lucide-react';

interface NavigationBarProps {
  session: Session | null;
}

export default function NavigationBar({ session }: NavigationBarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className='sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60'>
      <div className='container flex h-16 items-center justify-between'>
        <div className='flex items-center gap-2'>
          <Heart className='h-6 w-6 text-amber-500' />
          <Link href='/' className='text-xl font-semibold'>
            MemoryBook
          </Link>
        </div>

        {/* Desktop navigation */}
        <nav className='hidden md:flex items-center gap-6'>
          {/* Landing page sections - lighter text */}
          <Link
            href='/#features'
            className='text-sm font-medium text-gray-600 hover:text-amber-500 transition-colors'
          >
            Features
          </Link>
          <Link
            href='/#how-it-works'
            className='text-sm font-medium text-gray-600 hover:text-amber-500 transition-colors'
          >
            How it works
          </Link>
          <Link
            href='/#testimonials'
            className='text-sm font-medium text-gray-600 hover:text-amber-500 transition-colors'
          >
            Testimonials
          </Link>
          <Link
            href='/#pricing'
            className='text-sm font-medium text-gray-600 hover:text-amber-500 transition-colors'
          >
            Pricing
          </Link>
          <Link
            href='/#contact'
            className='text-sm font-medium text-gray-600 hover:text-amber-500 transition-colors'
          >
            Contact
          </Link>

          {/* Visual separator */}
          <div className='h-4 w-0.5 bg-gray-300'></div>

          {/* App pages - darker text, more prominent */}
          <Link
            href='/memorials'
            className='text-sm font-semibold text-gray-900 hover:text-amber-500 transition-colors'
          >
            Find a Memorial
          </Link>
          <Link
            href='/designs'
            className='text-sm font-semibold text-gray-900 hover:text-amber-500 transition-colors'
          >
            Designs
          </Link>
        </nav>

        {/* Desktop auth buttons */}
        <div className='hidden md:flex items-center gap-4'>
          <AuthButtons session={session} />
        </div>

        {/* Mobile menu button */}
        <div className='md:hidden'>
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className='inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-amber-500 hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-500'
          >
            <span className='sr-only'>Open main menu</span>
            {isMenuOpen ? (
              <X className='block h-6 w-6' aria-hidden='true' />
            ) : (
              <Menu className='block h-6 w-6' aria-hidden='true' />
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className='md:hidden border-t bg-white shadow-lg'>
          <div className='py-6'>
            {/* Primary navigation */}
            <div className='px-6 mb-6'>
              <div className='space-y-1'>
                <Link
                  href='/memorials'
                  className='flex items-center px-4 py-3 rounded-lg text-base font-semibold text-gray-900 hover:bg-amber-50 hover:text-amber-600 transition-all duration-200'
                  onClick={() => setIsMenuOpen(false)}
                >
                  Find a Memorial
                </Link>
                <Link
                  href='/designs'
                  className='flex items-center px-4 py-3 rounded-lg text-base font-semibold text-gray-900 hover:bg-amber-50 hover:text-amber-600 transition-all duration-200'
                  onClick={() => setIsMenuOpen(false)}
                >
                  Designs
                </Link>
              </div>
            </div>

            {/* Secondary navigation */}
            <div className='px-6 mb-6'>
              <div className='border-t border-gray-100 pt-6'>
                <div className='space-y-1'>
                  <Link
                    href='/#how-it-works'
                    className='flex items-center px-4 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-200'
                    onClick={() => setIsMenuOpen(false)}
                  >
                    How it works
                  </Link>
                  <Link
                    href='/#faqs'
                    className='flex items-center px-4 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-200'
                    onClick={() => setIsMenuOpen(false)}
                  >
                    FAQs
                  </Link>
                  <Link
                    href='/#pricing'
                    className='flex items-center px-4 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-200'
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Pricing
                  </Link>
                  <Link
                    href='/#contact'
                    className='flex items-center px-4 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-200'
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Contact
                  </Link>
                </div>
              </div>
            </div>

            {/* Auth section */}
            <div className='px-6'>
              <div className='border-t border-gray-100 pt-6'>
                <div onClick={() => setIsMenuOpen(false)}>
                  <AuthButtons session={session} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
