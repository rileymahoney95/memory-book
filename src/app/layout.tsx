import type { Metadata } from 'next';
import { Geist, Geist_Mono, Inter } from 'next/font/google';
import './globals.css';
import NavigationBar from '../components/navigation/navigation-bar';
import { authOptions } from '@/lib/auth';
import { getServerSession } from 'next-auth/next';
import Providers from './providers';
import { Toaster } from '@/components/ui/toaster';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
});

// const crimsonText = Crimson_Text({
//   subsets: ['latin'],
//   weight: ['400', '600', '700'],
//   variable: '--font-crimson',
// });

// const sourceSans = Source_Sans_3({
//   subsets: ['latin'],
//   weight: ['300', '400', '500', '600', '700'],
//   variable: '--font-source-sans',
// });

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Memory Book',
  description: 'Memory Book',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);

  return (
    <html lang='en'>
      <body
        suppressHydrationWarning
        // className={`${sourceSans.variable} ${crimsonText.variable} ${inter.variable} ${geistSans.variable} ${geistMono.variable} font-sans antialiased`}
        className={`${geistSans.variable} ${geistMono.variable} ${inter.className} antialiased`}
      >
        <Providers>
          <NavigationBar session={session} />
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
