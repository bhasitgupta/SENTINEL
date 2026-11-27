import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { TopBar, EmergencyFooter } from '@/components/layout/Chrome';
import { FamilyView } from '@/components/family/FamilyView';

export const metadata: Metadata = { title: 'Parivaar / Family' };

export default function FamilyPage(): ReactNode {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar back />
      <main id="main" className="flex-1">
        <FamilyView />
      </main>
      <EmergencyFooter />
    </div>
  );
}
