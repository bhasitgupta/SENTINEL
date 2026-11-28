'use client';

import type { ReactNode } from 'react';
import { useFamily } from '@/hooks/useFamily';
import { useApp } from '@/components/providers/AppProvider';
import { Reveal } from '@/components/ui/Misc';
import { FamilyForm } from './FamilyForm';
import { CheckHistory, DeleteData } from './CheckHistory';

export function FamilyView(): ReactNode {
  const { s } = useApp();
  const { family, status, save } = useFamily();
  return (
    <div className="mx-auto grid max-w-6xl animate-rise grid-cols-1 gap-10 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-x-16 lg:px-8 lg:py-10">
      <header className="lg:col-span-2">
        <h1 className="display text-[2.4rem] lg:text-[3rem]">{s.familyTitle}</h1>
        <p className="mt-1 text-lg text-ink-muted">{s.familySub}</p>
      </header>
      {status === 'loading' ? (
        <p className="text-lg text-ink-muted">{s.loading}</p>
      ) : (
        <FamilyForm family={family} onSave={save} />
      )}
      <div className="flex flex-col gap-10 lg:col-start-2 lg:row-start-2">
        <Reveal as="section" className="flex flex-col gap-4">
          <h2 className="text-xl font-extrabold">{s.historyTitle}</h2>
          <CheckHistory />
        </Reveal>
        <Reveal as="section" className="border-t border-line pt-6">
          <DeleteData />
        </Reveal>
      </div>
    </div>
  );
}
