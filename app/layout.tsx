import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { AppLanguage } from '@/lib/schemas/common';
import { AppProvider } from '@/components/providers/AppProvider';
import { SmoothScroll } from '@/components/providers/SmoothScroll';
import { NativeBoot } from '@/components/providers/NativeBoot';
// Self-hosted fonts (Fontsource, SIL OFL). Bundled at build time: no request to Google Fonts,
// so builds are deterministic and visitors' IPs are never sent to a third party.
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-800.css';
import '@fontsource/noto-sans/latin-ext-400.css';
import '@fontsource/noto-sans/latin-ext-600.css';
import '@fontsource/noto-sans/latin-ext-800.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-600.css';
import '@fontsource/noto-sans-devanagari/devanagari-800.css';
import '@fontsource/tiro-devanagari-hindi/latin-400.css';
import '@fontsource/tiro-devanagari-hindi/devanagari-400.css';
import './globals.css';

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
  // Draw under notches / system bars (phones, native app); header and footer pad by the safe area.
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: ReactNode }): Promise<ReactNode> {
  // The native app is a static bundle (no request cookies); it restores language and consent
  // from device storage on start (AppProvider).
  const jar = process.env.NEXT_PUBLIC_TARGET === 'mobile' ? null : await cookies();
  const lang = AppLanguage.catch('hinglish').parse(jar?.get('af_lang')?.value);
  const consent = jar?.get('af_consent')?.value === '1';

  return (
    <html lang={lang === 'en' ? 'en' : 'hi'}>
      <body>
        <AppProvider initialLang={lang} initialConsent={consent}>
          <SmoothScroll />
          <NativeBoot />
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
