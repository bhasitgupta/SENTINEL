'use client';

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { pageCopy } from '@/lib/i18n/pages';
import { Icon } from '@/components/ui/Icon';

/**
 * Desktop/tablet-landscape companion to the talk panel: the question, the three steps and the
 * 1930 lifeline, always in view while the conversation runs on the right. Hidden on phones,
 * where the talk panel carries the heading itself.
 */
/** Position in the page-load sequence (see .stagger in globals.css). */
const at = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties;

export function HomeIntro(): ReactNode {
  const { s, lang } = useApp();
  const p = pageCopy(lang);

  return (
    <aside className="hidden lg:block" aria-labelledby="home-heading-desk">
      <div className="stagger flex flex-col gap-8 pb-10">
        <div style={at(0)}>
          <h1 id="home-heading-desk" className="display max-w-[13ch] text-[3rem] text-white xl:text-[3.4rem]">
            {s.homeHeading}
          </h1>
          <p className="mt-5 max-w-[30ch] text-xl text-ink-muted">{s.homeSub}</p>
        </div>

        <ol className="flex flex-col" aria-label={p.stepsTitle} style={at(2)}>
          {p.steps.map((st, i) => (
            <li
              key={st.title}
              className="grid grid-cols-[2.8rem_1fr] gap-4 border-t border-line py-4 last:border-b"
            >
              <span aria-hidden="true" className="display pt-0.5 text-[1.8rem] leading-none text-brand-300">
                {i + 1}
              </span>
              <div>
                <h2 className="text-lg font-extrabold">{st.title.replace(/^\d+\.\s*/, '')}</h2>
                <p className="mt-1 max-w-[42ch] text-base text-ink-muted">{st.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div
          className="lift rounded-[1.5rem] bg-white p-6 text-black hover:shadow-[0_20px_60px_-25px_rgb(255_255_255/0.5)]"
          style={at(4)}
        >
          <p className="display text-[1.7rem] text-brand">{s.lostTitle}</p>
          <p className="mt-2 max-w-[34ch] text-base text-black/75">{s.lostBody}</p>
          <a
            href="tel:1930"
            className="mt-4 inline-flex min-h-[2.8rem] items-center gap-2 rounded-xl bg-brand px-5 text-lg font-extrabold text-white hover:bg-brand-600"
          >
            <Icon name="phone" size={22} />
            {s.call1930}
          </a>
        </div>

        <p className="flex flex-wrap items-center gap-2 text-base text-ink-faint" style={at(5)}>
          <Icon name="shield" size={20} className="text-brand-300" />
          <span>{s.consentLines[1]}</span>
          <Link
            href="/privacy"
            className="ml-1 underline decoration-line-strong underline-offset-4 hover:text-white"
          >
            {s.privacyLink}
          </Link>
        </p>
      </div>
    </aside>
  );
}
