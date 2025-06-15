'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function MemorialNav() {
  const pathname = usePathname();

  // Extract the memorial ID from the pathname
  // Pattern: /memorial/{id} or /memorial/{id}/memories or /memorial/{id}/memories/share
  const memorialIdMatch = pathname.match(/\/memorial\/([^\/]+)/);
  const memorialId = memorialIdMatch ? memorialIdMatch[1] : '';

  if (!memorialId) {
    return null; // Don't render navigation if we can't determine the memorial ID
  }

  return (
    <nav className='py-1'>
      <div className='flex justify-center overflow-x-auto no-scrollbar'>
        <Link
          href={`/memorial/${memorialId}`}
          className={`px-5 py-3 text-sm font-medium whitespace-nowrap transition-colors relative ${
            pathname === `/memorial/${memorialId}`
              ? 'text-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <span>Overview</span>
          {pathname === `/memorial/${memorialId}` && (
            <span className='absolute bottom-0 left-0 w-full h-0.5 bg-blue-600'></span>
          )}
        </Link>
        <Link
          href={`/memorial/${memorialId}/memories`}
          className={`px-5 py-3 text-sm font-medium whitespace-nowrap transition-colors relative ${
            pathname.includes('/memories') && !pathname.includes('/share')
              ? 'text-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <span>Memory Wall</span>
          {pathname.includes('/memories') && !pathname.includes('/share') && (
            <span className='absolute bottom-0 left-0 w-full h-0.5 bg-blue-600'></span>
          )}
        </Link>
        <Link
          href={`/memorial/${memorialId}/memories/share`}
          className={`px-5 py-3 text-sm font-medium whitespace-nowrap transition-colors relative ${
            pathname.includes('/memories/share')
              ? 'text-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <span>Share a Memory</span>
          {pathname.includes('/memories/share') && (
            <span className='absolute bottom-0 left-0 w-full h-0.5 bg-blue-600'></span>
          )}
        </Link>
      </div>
    </nav>
  );
}
