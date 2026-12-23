import type { Metadata, Viewport } from 'next';
import { Anek_Telugu } from 'next/font/google';
import { BasketDrawer } from '@/components/BasketDrawer';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { SmoothScroll } from '@/components/SmoothScroll';
import { ShopProvider } from '@/lib/shop';
import './globals.css';

const anek = Anek_Telugu({ subsets: ['latin', 'latin-ext', 'telugu'], axes: ['wdth'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Organica: organic vegetables and fruit from one store near you', template: '%s | Organica' },
  description: 'Verified organic produce from a single local store, packed after you order and paid for at your door.',
};

export const viewport: Viewport = { themeColor: '#ffbf2b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={anek.className}>
        <ShopProvider>
          <SmoothScroll />
          <Header />
          <main id="content">{children}</main>
          <Footer />
          <BasketDrawer />
        </ShopProvider>
      </body>
    </html>
  );
}
