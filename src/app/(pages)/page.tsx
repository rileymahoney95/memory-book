import {
  BENEFITS,
  HOW_IT_WORKS,
  KEY_FEATURES,
  PROBLEM,
  SOLUTION,
} from '@/constants/landing-page-copy';
import CTAButton from '@/app/components/buttons/cta-button';
import Link from 'next/link';

const EXAMPLE_MEMORIAL_ID = 'example-123';

export default function Home() {
  return (
    <div className='min-h-screen'>
      <main className='max-w-6xl mx-auto px-4'>
        {/* Hero Section */}
        <section id='main' className='py-20'>
          <div className='text-center'>
            <h1 className='text-4xl font-bold mb-4'>
              Honor Their Memory - Without the Overwhelm
            </h1>
            <p className='text-lg mb-6'>
              Losing a loved one is hard. Creating a tribute shouldn&apos;t be.
            </p>
            <p className='text-lg mb-6'>
              MemoryBook offers a modern, meaningful, easy-to-use way to honor
              their legacy - bringing family and friends together to share
              written, audio, photo, and video memories in a private online
              space and preserving those moments in a beautifully crafted
              keepsake book.
            </p>
            <CTAButton />
          </div>
        </section>

        {/* Example Memorial Section */}
        <section className='py-10 border-t'>
          <h2 className='text-3xl font-bold text-center mb-6'>
            See It In Action
          </h2>
          <div className='max-w-2xl mx-auto text-center'>
            <p className='text-lg mb-6'>
              Explore our example memorial to see how MemoryBook helps preserve
              and share precious memories.
            </p>
            <div className='flex justify-center gap-4'>
              <Link
                href={`/memorial/${EXAMPLE_MEMORIAL_ID}`}
                className='px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors'
              >
                View Example Memorial
              </Link>
              <Link
                href={`/memorial/${EXAMPLE_MEMORIAL_ID}/media`}
                className='px-4 py-2 border border-blue-500 text-blue-500 rounded-lg hover:bg-blue-50 transition-colors'
              >
                Browse Media Gallery
              </Link>
            </div>
          </div>
        </section>

        {/* Key Features */}
        <section id='features' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>Key Features</h2>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-8'>
            {KEY_FEATURES.map((feature, index) => (
              <div key={index} className='p-6 border rounded-lg'>
                <h3 className='text-xl font-semibold mb-2'>
                  {feature.icon} {feature.title}
                </h3>
                <p>{feature.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Problem */}
        <section id='problem' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>The Problem</h2>
          <div className='flex flex-col gap-4'>
            {PROBLEM.map((problem, index) => (
              <div key={index} className='p-6 rounded-lg'>
                <h3 className='text-xl font-semibold mb-2'>
                  {' '}
                  ❌ {problem.title}
                </h3>
                <p>{problem.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Solution */}
        <section id='stats' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>Solution</h2>
          <div className='flex flex-col gap-4'>
            {SOLUTION.map((solution, index) => (
              <div key={index} className='p-6 rounded-lg'>
                <h3 className='text-xl font-semibold mb-2'>
                  {' '}
                  ✅ {solution.title}
                </h3>
                <p>{solution.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Benefits */}
        <section id='benefits' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>Benefits</h2>
          <div className='grid grid-cols-2 gap-8'>
            {BENEFITS.map((benefit, index) => (
              <div key={index} className='p-6 rounded-lg'>
                <h3 className='text-xl font-semibold mb-2'>
                  {' '}
                  💡 {benefit.title}
                </h3>
                <p>{benefit.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id='how-it-works' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>
            How it works?
          </h2>
          <div className='flex flex-col gap-6'>
            {HOW_IT_WORKS.map((step, index) => (
              <div key={index} className='flex gap-4 items-center'>
                <div className='w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center'>
                  {index + 1}
                </div>
                <div className='flex flex-col'>
                  <p className='text-xl font-semibold'>{step.title}</p>
                  <p className='text-lg'>{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Integrations */}
        <section id='integrations' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>Integrations</h2>
          <div className='border rounded-lg p-4'>
            <p className='text-xl font-semibold mb-4'>Coming soon...</p>
            <p className='text-lg mb-4'>📌 Featured Integrations</p>
            <p className='text-lg mb-4'>
              🔗 Social Media Imports Easily pull photos, posts, and videos from
              Facebook, Instagram, and Google Photos to enrich your MemoryBook.
            </p>
            <p className='text-lg mb-4'>
              📧 Email & Messaging Send tribute invitations via Gmail, Outlook,
              and SMS so family and friends can contribute effortlessly.
            </p>
            <p className='text-lg mb-4'>
              🎥 Video & Audio Hosting • Supports YouTube, Vimeo, and Voice
              Recordings, allowing you to include spoken tributes and video
              memories.
            </p>
            <p className='text-lg mb-4'>
              🖼 Cloud Storage Compatibility • Upload directly from Google Drive,
              Dropbox, and iCloud to keep all media organized in one place.
            </p>
            <p className='text-lg mb-4'>
              🖥 Print-Ready Formats • Automatically format your MemoryBook for
              high-quality printing, ensuring a professionally designed
              keepsake.
            </p>
            <p className='text-lg mb-4'>
              🌐 Custom Domain & Website Options • Upgrade to a custom memorial
              domain (e.g., RememberJohn.com) for a personalized touch.
            </p>
          </div>
        </section>

        {/* Testimonials */}
        <section id='testimonials' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>Testimonials</h2>
          <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6'>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className='p-6 border rounded-lg'>
                <div className='flex items-center gap-2 mb-4'>
                  <div className='w-10 h-10 rounded-full bg-gray-200'></div>
                  <div>
                    <p className='font-semibold'>Customer Name</p>
                    <div className='flex gap-1'>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span key={star}>⭐</span>
                      ))}
                    </div>
                  </div>
                </div>
                <p>Testimonial content goes here</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id='faqs' className='py-10'>
          <h2 className='text-3xl font-bold text-center mb-10'>FAQ</h2>
          <div className='flex flex-col gap-4 max-w-2xl mx-auto'>
            {[1, 2, 3].map((i) => (
              <div key={i} className='p-4 border rounded-lg'>
                <h3 className='font-semibold mb-2'>Question {i}?</h3>
                <p>Answer goes here</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section id='pricing' className='py-20 text-center'>
          <div className='max-w-2xl mx-auto'>
            <h2 className='text-3xl font-bold mb-6'>Ready to get started?</h2>
            <button className='bg-blue-600 text-white px-8 py-3 rounded-lg'>
              Start Free Trial
            </button>
          </div>
        </section>
      </main>

      <footer className='bg-gray-100 py-8'>
        <div className='max-w-6xl mx-auto px-4 flex justify-between items-center'>
          <div className='flex gap-6'>
            <a href='#features'>Features</a>
            <a href='#pricing'>Pricing</a>
            <a href='#how-it-works'>How it Works</a>
            <a href='#faqs'>FAQs</a>
          </div>
          <div className='flex gap-4'>
            <a href='#' aria-label='Twitter'>
              X
            </a>
            <a href='#' aria-label='Facebook'>
              F
            </a>
            <a href='#' aria-label='Instagram'>
              I
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
