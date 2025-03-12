'use client';

import { Session } from 'next-auth';
import Link from 'next/link';
import AuthButtons from './auth-buttons';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface NavigationBarProps {
  session: Session | null;
}

export default function NavigationBar({ session }: NavigationBarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className='sticky top-0 z-50 bg-white shadow-sm border-b border-gray-200'>
      <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'>
        <div className='flex justify-between items-center h-16'>
          <div className='flex items-center'>
            <Link href='/' className='font-semibold text-lg text-blue-600'>
              Memory Book
            </Link>
          </div>

          {/* Desktop navigation */}
          <div className='hidden md:flex items-center space-x-6'>
            <div className='flex items-center space-x-6'>
              <Link
                href='/memorials'
                className='text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium'
              >
                Find a Memorial
              </Link>
              <Link
                href='/designs'
                className='text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium'
              >
                Designs
              </Link>
              <Link
                href='/#how-it-works'
                className='text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium'
              >
                How it works
              </Link>
              <Link
                href='/#faqs'
                className='text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium'
              >
                FAQs
              </Link>
              <Link
                href='/#pricing'
                className='text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium'
              >
                Pricing
              </Link>
              <Link
                href='/#contact'
                className='text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium'
              >
                Contact
              </Link>
            </div>
            <div className='flex items-center pl-6 border-l border-gray-200'>
              <AuthButtons session={session} />
            </div>
          </div>

          {/* Mobile menu button */}
          <div className='md:hidden'>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className='inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500'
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
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className='md:hidden'>
          <div className='px-2 pt-2 pb-3 space-y-1 sm:px-3'>
            <Link
              href='/designs'
              className='block px-3 py-2 rounded-md text-base font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              onClick={() => setIsMenuOpen(false)}
            >
              Designs
            </Link>
            <Link
              href='/#how-it-works'
              className='block px-3 py-2 rounded-md text-base font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              onClick={() => setIsMenuOpen(false)}
            >
              How it works
            </Link>
            <Link
              href='/#faqs'
              className='block px-3 py-2 rounded-md text-base font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              onClick={() => setIsMenuOpen(false)}
            >
              FAQs
            </Link>
            <Link
              href='/#pricing'
              className='block px-3 py-2 rounded-md text-base font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              onClick={() => setIsMenuOpen(false)}
            >
              Pricing
            </Link>
            <Link
              href='/#contact'
              className='block px-3 py-2 rounded-md text-base font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              onClick={() => setIsMenuOpen(false)}
            >
              Contact
            </Link>
          </div>
          <div className='pt-4 pb-3 border-t border-gray-200'>
            <div className='px-3 space-y-1'>
              <div onClick={() => setIsMenuOpen(false)}>
                <AuthButtons session={session} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
