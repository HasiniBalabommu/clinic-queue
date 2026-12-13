import type { Metadata, Viewport } from 'next';
import { Mukta } from 'next/font/google';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { Providers } from './ui';
import './globals.css';

const font = Mukta({ subsets: ['latin', 'devanagari'], weight: ['400', '600', '800'], display: 'swap' });
export const metadata: Metadata = { title: { default: 'Clinic Queue', template: '%s · Clinic Queue' }, description: 'Book a clinic token from home, watch the queue live and know when to leave.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b5d57' };

export default async function Layout({ children }: { children: ReactNode }) {
  const lang = (await cookies()).get('lang')?.value === 'hi' ? 'hi' : 'en';
  return <html lang={lang} className={font.className}><body><Providers start={lang}>{children}</Providers></body></html>;
}
