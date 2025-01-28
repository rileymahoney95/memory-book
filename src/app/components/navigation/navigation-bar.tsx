'use client';

import { Session } from 'next-auth';

import Link from 'next/link';
import AuthButtons from './auth-buttons';

interface NavigationBarProps {
  session: Session | null;
}

export default function NavigationBar({ session }: NavigationBarProps) {
  return (
    <div className='sticky top-0 z-50 bg-white border-b-2 border-gray-200'>
      <nav className='flex justify-between items-center w-1/2 mx-auto p-4'>
        <div className='flex items-center gap-4'>
          <Link href='/'>Memory Book</Link>
          <Link href='/designs'>Designs</Link>
          <Link href='/#how-it-works'>How it works</Link>
          <Link href='/#faqs'>FAQs</Link>
          <Link href='/#pricing'>Pricing</Link>
          <Link href='/#contact'>Contact</Link>
        </div>
        <div className='flex items-center gap-4'>
          <div className='mt-2'>
            <AuthButtons session={session} />
          </div>
        </div>
      </nav>
    </div>
  );
}
