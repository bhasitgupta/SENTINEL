import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { TopBar, EmergencyFooter } from '@/components/layout/Chrome';
import { PrivacyView } from '@/components/about/PrivacyView';

export const metadata: Metadata = { title: 'Privacy' };

export default function PrivacyPage(): ReactNode {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar back />
      <main id="main" className="flex-1">
        <PrivacyView />
      </main>
      <EmergencyFooter />
    </div>
  );
}
