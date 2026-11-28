import type { ReactNode } from 'react';
import { TopBar, EmergencyFooter } from '@/components/layout/Chrome';
import { TalkFlow } from '@/components/talk/TalkFlow';
import { HomeIntro } from '@/components/home/HomeIntro';
import { ConsentSheet } from '@/components/onboarding/Onboarding';

export default function HomePage(): ReactNode {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main
        id="main"
        className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-12 lg:px-8 lg:pt-8 xl:gap-20"
      >
        <HomeIntro />
        <TalkFlow />
      </main>
      <EmergencyFooter />
      <ConsentSheet />
    </div>
  );
}
