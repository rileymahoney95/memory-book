'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function MemorialNav() {
  const pathname = usePathname();

  // Extract the memorial ID from the pathname
  // Pattern: /memorial/{id} or /memorial/{id}/media or /memorial/{id}/media/upload
  const memorialIdMatch = pathname.match(/\/memorial\/([^\/]+)/);
  const memorialId = memorialIdMatch ? memorialIdMatch[1] : '';

  if (!memorialId) {
    return null; // Don't render navigation if we can't determine the memorial ID
  }

  return (
    <nav className='bg-white border-b border-gray-200 shadow-sm'>
      <div className='max-w-7xl mx-auto px-6'>
        <div className='flex overflow-x-auto no-scrollbar'>
          <Link
            href={`/memorial/${memorialId}`}
            className={`px-5 py-4 text-sm font-medium whitespace-nowrap transition-colors relative ${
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
            href={`/memorial/${memorialId}/media`}
            className={`px-5 py-4 text-sm font-medium whitespace-nowrap transition-colors relative ${
              pathname.includes('/media') && !pathname.includes('/upload')
                ? 'text-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span>Media Gallery</span>
            {pathname.includes('/media') && !pathname.includes('/upload') && (
              <span className='absolute bottom-0 left-0 w-full h-0.5 bg-blue-600'></span>
            )}
          </Link>
          <Link
            href={`/memorial/${memorialId}/media/upload`}
            className={`px-5 py-4 text-sm font-medium whitespace-nowrap transition-colors relative ${
              pathname.includes('/media/upload')
                ? 'text-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span>Upload Media</span>
            {pathname.includes('/media/upload') && (
              <span className='absolute bottom-0 left-0 w-full h-0.5 bg-blue-600'></span>
            )}
          </Link>
        </div>
      </div>
    </nav>
  );
}
