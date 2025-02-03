'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const EXAMPLE_MEMORIAL_ID = 'example-123';

export default function MemorialNav() {
  const pathname = usePathname();

  return (
    <nav className='bg-white shadow-sm'>
      <div className='max-w-7xl mx-auto px-4'>
        <div className='flex space-x-8'>
          <Link
            href={`/memorial/${EXAMPLE_MEMORIAL_ID}`}
            className={`px-3 py-2 text-sm font-medium ${
              pathname === `/memorial/${EXAMPLE_MEMORIAL_ID}`
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Overview
          </Link>
          <Link
            href={`/memorial/${EXAMPLE_MEMORIAL_ID}/media`}
            className={`px-3 py-2 text-sm font-medium ${
              pathname.includes('/media')
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Media Gallery
          </Link>
          <Link
            href={`/memorial/${EXAMPLE_MEMORIAL_ID}/media/upload`}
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
