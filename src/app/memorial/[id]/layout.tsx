import MemorialNav from '@/app/components/navigation/memorial-nav';

export default function MemorialLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div>
      <MemorialNav />
      {children}
    </div>
  );
}
