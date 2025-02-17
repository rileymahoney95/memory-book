import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { redirect } from 'next/navigation';

export default async function MemorialPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    redirect('/api/auth/signin');
  }

  const { id } = await params;
  const memorialId = String(id);

  if (memorialId === 'example-123') {
    return (
      <div className='max-w-4xl mx-auto p-6'>
        <div className='mb-8'>
          <h1 className='text-3xl font-bold mb-2'>James Smith Memorial</h1>
          <p className='text-gray-600'>1945 - 2024</p>
        </div>

        <div className='prose max-w-none'>
          <p className='text-lg mb-6'>
            This is an example memorial page showcasing how MemoryBook helps
            preserve and share precious memories of your loved ones.
          </p>

          <div className='bg-blue-50 p-6 rounded-lg mb-8'>
            <h2 className='text-xl font-semibold mb-4'>About James</h2>
            <p>
              James was a beloved father, grandfather, and friend who touched
              countless lives with his warmth, wisdom, and unforgettable sense
              of humor. His passion for teaching and dedication to his community
              left an indelible mark on all who knew him.
            </p>
          </div>

          <div className='grid md:grid-cols-2 gap-6'>
            <div className='border p-6 rounded-lg'>
              <h2 className='text-xl font-semibold mb-4'>Quick Facts</h2>
              <ul className='space-y-2'>
                <li>Born: March 15, 1945 in Boston, MA</li>
                <li>Career: High School Mathematics Teacher (1968-2010)</li>
                <li>Hobbies: Chess, Photography, Gardening</li>
                <li>Family: 3 Children, 7 Grandchildren</li>
              </ul>
            </div>

            <div className='border p-6 rounded-lg'>
              <h2 className='text-xl font-semibold mb-4'>Memorial Service</h2>
              <p>
                A celebration of life will be held on April 15, 2024, at Central
                Community Church. All are welcome to join us in remembering
                James and sharing stories of how he touched our lives.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // For real memorials, you would fetch data from your database
  return (
    <div className='max-w-4xl mx-auto p-6'>
      <h1 className='text-3xl font-bold mb-6'>Memorial Not Found</h1>
      <p>The requested memorial could not be found.</p>
    </div>
  );
}
