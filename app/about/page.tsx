import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { TopBar, EmergencyFooter } from '@/components/layout/Chrome';
import { AboutView } from '@/components/about/AboutView';

export const metadata: Metadata = { title: 'How it works' };

export default function AboutPage(): ReactNode {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar back />
      <main id="main" className="flex-1">
        <AboutView />
      </main>
      <EmergencyFooter />
    </div>
  );
}
