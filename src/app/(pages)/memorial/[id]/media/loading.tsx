export default function Loading() {
  return (
    <div className='max-w-7xl mx-auto p-6'>
      <div className='flex justify-between items-center mb-8'>
        <div className='h-8 w-48 bg-gray-200 rounded animate-pulse' />
        <div className='h-10 w-24 bg-gray-200 rounded animate-pulse' />
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className='aspect-video bg-gray-200 rounded animate-pulse'
          />
        ))}
      </div>
    </div>
  );
}
