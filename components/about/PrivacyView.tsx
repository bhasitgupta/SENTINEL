'use client';

import type { ReactNode } from 'react';
import { pageCopy } from '@/lib/i18n/pages';
import { useApp } from '@/components/providers/AppProvider';
import { Reveal } from '@/components/ui/Misc';

/** Plain-language privacy note (SECURITY_PRIVACY §2), in the user's language. */
export function PrivacyView(): ReactNode {
  const { lang } = useApp();
  const p = pageCopy(lang);
  return (
    <article className="mx-auto flex max-w-2xl animate-rise flex-col gap-6 px-4 py-6 lg:py-12">
      <header>
        <h1 className="display text-[2.4rem]">{p.privacyTitle}</h1>
        <p className="mt-2 text-lg text-ink-muted">{p.privacyIntro}</p>
      </header>
      {p.privacy.map((sec, i) => (
        <Reveal
          as="section"
          key={sec.title}
          delay={i * 60}
          className="rounded-2xl border border-line bg-surface p-5"
        >
          <h2 className="text-xl font-extrabold text-brand-100">{sec.title}</h2>
          <p className="mt-2 text-lg">{sec.body}</p>
        </Reveal>
      ))}
    </article>
  );
}
