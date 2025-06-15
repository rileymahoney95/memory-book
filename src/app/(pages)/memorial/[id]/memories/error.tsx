'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className='max-w-7xl mx-auto p-6'>
      <div className='text-center py-12'>
        <h2 className='text-xl font-semibold text-red-600 mb-4'>
          Something went wrong!
        </h2>
        <p className='text-gray-600 mb-6'>{error.message}</p>
        <button
          onClick={reset}
          className='px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors'
        >
          Try again
        </button>
      </div>
    </div>
  );
}
