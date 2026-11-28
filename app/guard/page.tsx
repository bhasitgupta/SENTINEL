import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { TopBar, EmergencyFooter } from '@/components/layout/Chrome';
import { GuardView } from '@/components/guard/GuardView';

export const metadata: Metadata = { title: 'Suraksha / Protection' };

export default function GuardPage(): ReactNode {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar back />
      <main id="main" className="flex-1">
        <GuardView />
      </main>
      <EmergencyFooter />
    </div>
  );
}
