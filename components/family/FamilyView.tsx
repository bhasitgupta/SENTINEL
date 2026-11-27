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
    <div className="mx-auto flex max-w-2xl flex-col gap-10 px-4 py-6">
      <header>
        <h1 className="text-[1.8rem] leading-tight font-extrabold tracking-tight">{s.familyTitle}</h1>
        <p className="mt-1 text-lg text-ink-muted">{s.familySub}</p>
      </header>
      {status === 'loading' ? <p className="text-lg text-ink-muted">{s.loading}</p> : <FamilyForm family={family} onSave={save} />}
      <Reveal as="section" className="flex flex-col gap-4">
        <h2 className="text-xl font-extrabold">{s.historyTitle}</h2>
        <CheckHistory />
      </Reveal>
      <Reveal as="section" className="border-t border-line pt-6">
        <DeleteData />
      </Reveal>
    </div>
  );
}
