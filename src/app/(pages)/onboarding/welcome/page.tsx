import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Heart, ChevronRight, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default async function WelcomePage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/auth/signup');
  }

  const userName = session.user.name?.split(' ')[0] || 'there';

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      {/* Main Content */}
      <main className='container flex items-center justify-center min-h-screen py-12'>
        <div className='w-full max-w-lg'>
          {/* Welcome Card */}
          <Card className='border-none shadow-xl bg-white/90 backdrop-blur'>
            <CardHeader className='text-center pb-6'>
              <div className='mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-600'>
                <Heart className='h-10 w-10 text-white' />
              </div>
              <CardTitle className='text-3xl font-bold mb-2'>
                Welcome to MemoryBook, {userName}
              </CardTitle>
              <p className='text-muted-foreground text-lg'>
                You&apos;re about to create something truly special - a
                beautiful digital memorial that will honor your loved one and
                bring family together.
              </p>
            </CardHeader>
            <CardContent className='space-y-8'>
              {/* Feature Highlights */}
              <div className='space-y-4'>
                <div className='flex items-start gap-3'>
                  <div className='flex h-8 w-8 items-center justify-center rounded-full bg-amber-100'>
                    <Sparkles className='h-4 w-4 text-amber-600' />
                  </div>
                  <div>
                    <h3 className='font-semibold text-gray-900'>
                      Beautiful Design
                    </h3>
                    <p className='text-sm text-muted-foreground'>
                      Create an elegant memorial page with photos and memories
                    </p>
                  </div>
                </div>
                <div className='flex items-start gap-3'>
                  <div className='flex h-8 w-8 items-center justify-center rounded-full bg-amber-100'>
                    <Heart className='h-4 w-4 text-amber-600' />
                  </div>
                  <div>
                    <h3 className='font-semibold text-gray-900'>
                      Share Memories
                    </h3>
                    <p className='text-sm text-muted-foreground'>
                      Invite family and friends to contribute their own stories
                      and photos
                    </p>
                  </div>
                </div>
                <div className='flex items-start gap-3'>
                  <div className='flex h-8 w-8 items-center justify-center rounded-full bg-amber-100'>
                    <ChevronRight className='h-4 w-4 text-amber-600' />
                  </div>
                  <div>
                    <h3 className='font-semibold text-gray-900'>
                      Preserve Forever
                    </h3>
                    <p className='text-sm text-muted-foreground'>
                      Keep their memory alive for generations to come
                    </p>
                  </div>
                </div>
              </div>

              {/* Call to Action */}
              <div className='space-y-4'>
                <Button
                  asChild
                  size='lg'
                  className='w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-lg py-6'
                >
                  <Link href='/onboarding/create-memorial'>
                    Create My First Memorial
                    <ChevronRight className='ml-2 h-5 w-5' />
                  </Link>
                </Button>

                <p className='text-center text-sm text-muted-foreground'>
                  This will only take a few minutes, and you can always add more
                  details later.
                </p>
              </div>

              {/* Trust Indicators */}
              <div className='pt-4 border-t border-gray-100'>
                <div className='flex items-center justify-center gap-1 text-sm text-muted-foreground'>
                  <Heart className='h-3 w-3' />
                  <span>Secure</span>
                  <span>•</span>
                  <span>Private</span>
                  <span>•</span>
                  <span>Respectful</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Background Decoration */}
      <div className='fixed inset-0 -z-10 overflow-hidden'>
        <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-amber-200/30 to-orange-300/30 blur-3xl'></div>
        <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-amber-300/30 blur-3xl'></div>
      </div>
    </div>
  );
}
