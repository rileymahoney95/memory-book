import { Metadata } from 'next';
import MemorialSearch from './memorial-search';

export const metadata: Metadata = {
  title: 'Find a Memorial | Memory Book',
  description:
    'Search for memorial pages to pay your respects and share memories',
};

export default function MemorialsPage() {
  return (
    <div className='min-h-screen bg-gradient-to-b from-amber-50 to-white'>
      <div className='max-w-5xl mx-auto py-12 px-4 sm:px-6 lg:px-8'>
        <div className='text-center mb-12'>
          <h1 className='text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl mb-6'>
            Find a Memorial
          </h1>
          <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
            Search for memorial pages to pay your respects and share memories of
            loved ones. Connect with families and contribute to their lasting
            legacy.
          </p>
        </div>

        <MemorialSearch />
      </div>
    </div>
  );
}
