import { Metadata } from 'next';
import MemorialSearch from './memorial-search';

export const metadata: Metadata = {
  title: 'Find a Memorial | Memory Book',
  description:
    'Search for memorial pages to pay your respects and share memories',
};

export default function MemorialsPage() {
  return (
    <div className='max-w-5xl mx-auto py-12 px-4 sm:px-6 lg:px-8'>
      <h1 className='text-3xl font-bold text-gray-900 mb-6'>Find a Memorial</h1>
      <p className='text-gray-600 mb-8'>
        Search for memorial pages by entering the first and/or last name of your
        loved one.
      </p>

      <MemorialSearch />
    </div>
  );
}
