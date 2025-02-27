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
    <nav className='bg-white shadow-sm'>
      <div className='max-w-7xl mx-auto px-4'>
        <div className='flex space-x-8'>
          <Link
            href={`/memorial/${memorialId}`}
            className={`px-3 py-2 text-sm font-medium ${
              pathname === `/memorial/${memorialId}`
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Overview
          </Link>
          <Link
            href={`/memorial/${memorialId}/media`}
            className={`px-3 py-2 text-sm font-medium ${
              pathname.includes('/media') && !pathname.includes('/upload')
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Media Gallery
          </Link>
          <Link
            href={`/memorial/${memorialId}/media/upload`}
            className={`px-3 py-2 text-sm font-medium ${
              pathname.includes('/media/upload')
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Upload Media
          </Link>
        </div>
      </div>
    </nav>
  );
}
