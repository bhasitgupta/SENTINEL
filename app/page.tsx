import type { ReactNode } from 'react';
import { TopBar, EmergencyFooter } from '@/components/layout/Chrome';
import { TalkFlow } from '@/components/talk/TalkFlow';
import { ConsentSheet } from '@/components/onboarding/Onboarding';

export default function HomePage(): ReactNode {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main id="main" className="flex flex-1 flex-col">
        <TalkFlow />
      </main>
      <EmergencyFooter />
      <ConsentSheet />
    </div>
  );
}
