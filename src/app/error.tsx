// app/error.tsx
'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    console.log(
      '[GlobalError] Component rendered due to error:',
      error?.message
    );
  }, [error]);

  return (
    <div className='min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center'>
      <h2 className='text-2xl font-semibold'>Something went wrong!</h2>
      <button
        onClick={() => reset()}
        className='px-4 py-2 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-medium'
      >
        Try again
      </button>
    </div>
  );
}
