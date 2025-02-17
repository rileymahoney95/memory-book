import Link from 'next/link';
import Image from 'next/image';

interface DesignThumbnailProps {
  href: string;
  src: string;
  title: string;
  description: string;
}

export default function DesignThumbnail({
  href,
  src,
  title,
  description,
}: DesignThumbnailProps) {
  return (
    <div className='grid gap-8 md:grid-cols-2 lg:grid-cols-3'>
      <Link href={href} target='_blank' className='block group'>
        <div className='relative overflow-hidden rounded-lg shadow-lg hover:shadow-xl transition-shadow'>
          {/* Thumbnail Container */}
          <div className='aspect-[4/5] relative bg-gradient-to-b from-sky-100 to-cyan-200'>
            {/* Ocean Background */}
            <div className='absolute inset-0'>
              <Image
                src={src}
                alt={`${title} site thumbnail`}
                fill
                className='object-cover'
                priority
              />
            </div>

            {/* Content Overlay */}
            <div className='absolute inset-0 bg-black/10'>
              <div className='absolute inset-x-0 top-1/4 text-center'>
                <h2 className='text-2xl font-serif text-white mb-2'>{title}</h2>
                <p className='text-sm text-white/90'>{description}</p>
              </div>
            </div>
          </div>

          {/* Caption */}
          <div className='p-4 bg-white'>
            <h3 className='font-medium'>{title}</h3>
            <p className='text-sm text-gray-600'>{description}</p>
          </div>
        </div>
      </Link>
    </div>
  );
}
