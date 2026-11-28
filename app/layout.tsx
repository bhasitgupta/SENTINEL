import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { Noto_Sans, Noto_Sans_Devanagari, Tiro_Devanagari_Hindi } from 'next/font/google';
import { AppLanguage } from '@/lib/schemas/common';
import { AppProvider } from '@/components/providers/AppProvider';
import { SmoothScroll } from '@/components/providers/SmoothScroll';
import './globals.css';

const noto = Noto_Sans({
  subsets: ['latin'],
  weight: ['400', '600', '800'],
  variable: '--font-noto',
  display: 'swap',
});
const notoDeva = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '600', '800'],
  variable: '--font-noto-deva',
  display: 'swap',
});

// Display face: an Indian print serif (Latin + Devanagari) for headlines and verdicts.
const tiro = Tiro_Devanagari_Hindi({
  subsets: ['latin', 'devanagari'],
  weight: '400',
  variable: '--font-tiro',
  display: 'swap',
});

const appUrl = process.env.APP_URL?.startsWith('http') ? process.env.APP_URL : 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: 'Sentinel · Pehle Poocho', template: '%s · Sentinel' },
  description:
    'A voice guardian older people in India talk to before they pay a suspicious caller. Pehle poocho, phir paisa bhejo.',
  applicationName: 'Sentinel',
  openGraph: {
    title: 'Sentinel · Pehle Poocho',
    description:
      'Before you send money, just ask. A voice-first scam guardian in Hindi, Hinglish and English.',
    type: 'website',
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#000000',
  colorScheme: 'dark',
};

export default async function RootLayout({ children }: { children: ReactNode }): Promise<ReactNode> {
  const jar = await cookies();
  const lang = AppLanguage.catch('hinglish').parse(jar.get('af_lang')?.value);
  const consent = jar.get('af_consent')?.value === '1';

  return (
    <html
      lang={lang === 'en' ? 'en' : 'hi'}
      className={`${noto.variable} ${notoDeva.variable} ${tiro.variable}`}
    >
      <body>
        <AppProvider initialLang={lang} initialConsent={consent}>
          <SmoothScroll />
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
