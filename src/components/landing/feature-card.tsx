import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';

interface FeatureCardProps {
  icon: ReactNode;
  title: string;
  description: string;
}

export default function FeatureCard({
  icon,
  title,
  description,
}: FeatureCardProps) {
  return (
    <Card className='border-none shadow-lg'>
      <CardContent className='pt-6'>
        <div className='mb-4'>{icon}</div>
        <h3 className='text-xl font-bold mb-2'>{title}</h3>
        <p className='text-muted-foreground'>{description}</p>
      </CardContent>
    </Card>
  );
}
