import MemorialNav from '@/app/components/navigation/memorial-nav';

export default function MemorialLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className='min-h-screen bg-gray-50'>
      <MemorialNav />
      <div className='pt-6 pb-12'>
        {children}
      </div>
    </div>
  );
}
