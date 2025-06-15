import Link from 'next/link';
import Image from 'next/image';
import {
  Heart,
  Users,
  ImageIcon,
  MessageCircle,
  Video,
  Headphones,
  ChevronRight,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import ScrollIndicator from '@/components/ui/scroll-indicator';
import TestimonialCard from '@/components/landing/testimonial-card';
import FeatureCard from '@/components/landing/feature-card';
import PricingCard from '@/components/landing/pricing-card';

export default function Home() {
  return (
    <div className='flex min-h-screen flex-col'>
      <main className='flex-1'>
        <section
          id='hero'
          className='relative overflow-hidden bg-gradient-to-b from-amber-50 to-white min-h-screen flex items-center'
        >
          <div className='container relative z-10'>
            <div className='grid gap-12 lg:grid-cols-2 lg:gap-8 items-center'>
              <div className='space-y-6'>
                <h1 className='text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl'>
                  Honor their memory,{' '}
                  <span className='text-amber-500'>together</span>
                </h1>
                <p className='text-lg text-muted-foreground md:text-xl'>
                  Create a beautiful digital memorial to celebrate the life of
                  your loved one. Share memories, photos, videos, and more with
                  family and friends.
                </p>
                <div className='flex flex-col sm:flex-row gap-4'>
                  <Button
                    size='lg'
                    className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
                  >
                    Create a Memorial
                  </Button>
                  <Button
                    size='lg'
                    variant='outline'
                    className='border-amber-500 text-amber-600 hover:bg-amber-50'
                  >
                    See Examples
                  </Button>
                </div>
              </div>
              <div className='relative mx-auto lg:mr-0'>
                <div className='relative rounded-2xl overflow-hidden shadow-xl'>
                  <Image
                    src='/placeholder.svg?height=600&width=800'
                    alt='MemoryBook example'
                    width={800}
                    height={600}
                    className='rounded-2xl'
                  />
                  <div className='absolute inset-0 bg-gradient-to-tr from-amber-500/20 to-transparent'></div>
                </div>
              </div>
            </div>
          </div>

          {/* Scroll indicator */}
          <ScrollIndicator />

          <div className='absolute top-0 right-0 -z-10 h-full w-full'>
            <div className='absolute right-0 top-0 h-full w-3/4 bg-gradient-to-l from-amber-100/30 to-transparent'></div>
          </div>
        </section>

        <section id='features' className='py-20 bg-white'>
          <div className='container'>
            <div className='text-center mb-16'>
              <h2 className='text-3xl font-bold tracking-tight sm:text-4xl mb-4'>
                Share memories in any format
              </h2>
              <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
                MemoryBook allows friends and family to contribute memories in
                multiple formats, creating a rich tapestry of remembrance.
              </p>
            </div>
            <div className='grid md:grid-cols-2 lg:grid-cols-3 gap-8'>
              <FeatureCard
                icon={<ImageIcon className='h-10 w-10 text-amber-500' />}
                title='Photo Memories'
                description='Upload and share cherished photos with captions and stories behind each moment.'
              />
              <FeatureCard
                icon={<MessageCircle className='h-10 w-10 text-amber-500' />}
                title='Written Stories'
                description='Share heartfelt messages, stories, and reflections about your loved one.'
              />
              <FeatureCard
                icon={<Video className='h-10 w-10 text-amber-500' />}
                title='Video Tributes'
                description='Record or upload video messages to capture emotions and memories in motion.'
              />
              <FeatureCard
                icon={<Headphones className='h-10 w-10 text-amber-500' />}
                title='Audio Memories'
                description='Share voice messages, favorite songs, or recorded stories in their honor.'
              />
              <FeatureCard
                icon={<Users className='h-10 w-10 text-amber-500' />}
                title='Collaborative Timeline'
                description='Build a collaborative life timeline with contributions from everyone who knew them.'
              />
              <FeatureCard
                icon={<Heart className='h-10 w-10 text-amber-500' />}
                title='Memorial Events'
                description='Organize and share details about memorial services, celebrations of life, and anniversaries.'
              />
            </div>
          </div>
        </section>

        <section
          id='how-it-works'
          className='py-20 bg-gradient-to-b from-white to-amber-50'
        >
          <div className='container'>
            <div className='text-center mb-16'>
              <h2 className='text-3xl font-bold tracking-tight sm:text-4xl mb-4'>
                How MemoryBook Works
              </h2>
              <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
                Creating and sharing a memorial is simple and meaningful with
                our intuitive platform.
              </p>
            </div>
            <div className='grid md:grid-cols-3 gap-8 max-w-4xl mx-auto'>
              <Card className='border-none shadow-lg bg-white'>
                <CardContent className='pt-6'>
                  <div className='mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600'>
                    <span className='text-xl font-semibold'>1</span>
                  </div>
                  <h3 className='text-xl font-bold mb-2'>Create a Memorial</h3>
                  <p className='text-muted-foreground'>
                    Set up a beautiful memorial page with photos, biographical
                    information, and personal details.
                  </p>
                </CardContent>
              </Card>
              <Card className='border-none shadow-lg bg-white'>
                <CardContent className='pt-6'>
                  <div className='mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600'>
                    <span className='text-xl font-semibold'>2</span>
                  </div>
                  <h3 className='text-xl font-bold mb-2'>
                    Invite Contributors
                  </h3>
                  <p className='text-muted-foreground'>
                    Share access with family and friends so they can add their
                    own memories and tributes.
                  </p>
                </CardContent>
              </Card>
              <Card className='border-none shadow-lg bg-white'>
                <CardContent className='pt-6'>
                  <div className='mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600'>
                    <span className='text-xl font-semibold'>3</span>
                  </div>
                  <h3 className='text-xl font-bold mb-2'>Preserve Forever</h3>
                  <p className='text-muted-foreground'>
                    Your memorial is securely stored and accessible for
                    generations to come, preserving their legacy.
                  </p>
                </CardContent>
              </Card>
            </div>
            <div className='mt-12 text-center'>
              <Button className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'>
                Start Your Memorial
              </Button>
            </div>
          </div>
        </section>

        <section id='testimonials' className='py-20 bg-amber-50'>
          <div className='container'>
            <div className='text-center mb-16'>
              <h2 className='text-3xl font-bold tracking-tight sm:text-4xl mb-4'>
                What Families Say
              </h2>
              <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
                Hear from families who have used MemoryBook to honor their loved
                ones.
              </p>
            </div>
            <div className='grid md:grid-cols-2 lg:grid-cols-3 gap-8'>
              <TestimonialCard
                quote="MemoryBook gave our family a way to come together and share memories of Dad that we'd never heard before. It's become a treasured keepsake."
                author='Sarah M.'
                location='Chicago, IL'
              />
              <TestimonialCard
                quote="The ability to collect videos from relatives who couldn't attend the memorial service was priceless. Now we have their stories preserved forever."
                author='James T.'
                location='Portland, OR'
              />
              <TestimonialCard
                quote="Creating Mom's memorial brought our family closer during a difficult time. We continue to add memories years later on special anniversaries."
                author='Elena R.'
                location='Miami, FL'
              />
            </div>
          </div>
        </section>

        <section id='pricing' className='py-20 bg-white'>
          <div className='container'>
            <div className='text-center mb-16'>
              <h2 className='text-3xl font-bold tracking-tight sm:text-4xl mb-4'>
                Simple, Transparent Pricing
              </h2>
              <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
                Choose the plan that works best for your memorial needs.
              </p>
            </div>
            <div className='grid md:grid-cols-3 gap-8 max-w-5xl mx-auto'>
              <PricingCard
                title='Essential'
                price='$99'
                description='One-time payment'
                features={[
                  '1 memorial page',
                  'Photo uploads (up to 100)',
                  'Text memories',
                  'Basic customization',
                  '5 years of hosting',
                ]}
                buttonText='Get Started'
                popular={false}
              />
              <PricingCard
                title='Premium'
                price='$199'
                description='One-time payment'
                features={[
                  '1 memorial page',
                  'Unlimited photo uploads',
                  'Video & audio memories',
                  'Advanced customization',
                  'Lifetime hosting',
                  'Memorial event management',
                ]}
                buttonText='Choose Premium'
                popular={true}
              />
              <PricingCard
                title='Family'
                price='$349'
                description='One-time payment'
                features={[
                  '3 memorial pages',
                  'Unlimited media uploads',
                  'All premium features',
                  'Family tree integration',
                  'Lifetime hosting',
                  'Priority support',
                ]}
                buttonText='Choose Family'
                popular={false}
              />
            </div>
          </div>
        </section>

        <section className='py-20 bg-gradient-to-r from-amber-500 to-orange-600 text-white'>
          <div className='container'>
            <div className='max-w-3xl mx-auto text-center'>
              <h2 className='text-3xl font-bold tracking-tight sm:text-4xl mb-6'>
                Start preserving precious memories today
              </h2>
              <p className='text-xl mb-8'>
                Create a beautiful memorial that honors your loved one and
                brings family and friends together.
              </p>
              <Button
                size='lg'
                variant='secondary'
                className='bg-white text-amber-600 hover:bg-amber-50'
              >
                Create Your Memorial <ChevronRight className='ml-2 h-4 w-4' />
              </Button>
            </div>
          </div>
        </section>
      </main>
      <footer className='bg-gray-900 text-gray-300 py-12'>
        <div className='container'>
          <div className='grid grid-cols-2 md:grid-cols-4 gap-8'>
            <div>
              <h3 className='font-semibold text-white mb-4'>MemoryBook</h3>
              <ul className='space-y-2'>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    About Us
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Our Mission
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Blog
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Contact
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className='font-semibold text-white mb-4'>Resources</h3>
              <ul className='space-y-2'>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Memorial Examples
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Grief Support
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    FAQs
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className='font-semibold text-white mb-4'>Legal</h3>
              <ul className='space-y-2'>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link
                    href='#'
                    className='hover:text-amber-400 transition-colors'
                  >
                    Cookie Policy
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className='font-semibold text-white mb-4'>Connect</h3>
              <div className='flex space-x-4'>
                <Link
                  href='#'
                  className='hover:text-amber-400 transition-colors'
                >
                  <span className='sr-only'>Facebook</span>
                  <svg
                    className='h-6 w-6'
                    fill='currentColor'
                    viewBox='0 0 24 24'
                    aria-hidden='true'
                  >
                    <path
                      fillRule='evenodd'
                      d='M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z'
                      clipRule='evenodd'
                    />
                  </svg>
                </Link>
                <Link
                  href='#'
                  className='hover:text-amber-400 transition-colors'
                >
                  <span className='sr-only'>Instagram</span>
                  <svg
                    className='h-6 w-6'
                    fill='currentColor'
                    viewBox='0 0 24 24'
                    aria-hidden='true'
                  >
                    <path
                      fillRule='evenodd'
                      d='M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z'
                      clipRule='evenodd'
                    />
                  </svg>
                </Link>
                <Link
                  href='#'
                  className='hover:text-amber-400 transition-colors'
                >
                  <span className='sr-only'>Twitter</span>
                  <svg
                    className='h-6 w-6'
                    fill='currentColor'
                    viewBox='0 0 24 24'
                    aria-hidden='true'
                  >
                    <path d='M8.29 20.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0022 5.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.072 4.072 0 012.8 9.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 012 18.407a11.616 11.616 0 006.29 1.84' />
                  </svg>
                </Link>
              </div>
              <div className='mt-6'>
                <h3 className='font-semibold text-white mb-4'>Subscribe</h3>
                <form className='flex'>
                  <input
                    type='email'
                    placeholder='Your email'
                    className='px-4 py-2 w-full rounded-l-md focus:outline-none focus:ring-2 focus:ring-amber-500 text-gray-900'
                  />
                  <Button
                    type='submit'
                    className='rounded-l-none bg-amber-500 hover:bg-amber-600'
                  >
                    Subscribe
                  </Button>
                </form>
              </div>
            </div>
          </div>
          <div className='mt-12 pt-8 border-t border-gray-800 text-center text-sm'>
            <p>© {new Date().getFullYear()} MemoryBook. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
