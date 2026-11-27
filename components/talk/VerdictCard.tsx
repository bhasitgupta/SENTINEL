'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import type { AppLanguage, Risk } from '@/lib/schemas/common';
import type { Verdict } from '@/lib/schemas/analyze';
import type { UiStrings } from '@/lib/i18n/strings';
import { LINE_1930 } from '@/lib/i18n/prompts';
import { Icon, type IconName } from '@/components/ui/Icon';

const STYLE: Record<Risk, { card: string; accent: string; icon: IconName; emoji: string }> = {
  high: { card: 'bg-high-bg border-high', accent: 'text-high', icon: 'alert', emoji: '⛔' },
  medium: { card: 'bg-med-bg border-med', accent: 'text-med', icon: 'info', emoji: '⚠️' },
  low: { card: 'bg-low-bg border-low', accent: 'text-low', icon: 'check', emoji: '✅' },
};

/** Render "…1930…" with the number emphasised, without hardcoding copy. */
function With1930({ text }: { text: string }): ReactNode {
  const parts = text.split('1930');
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 ? <strong className="text-white">1930</strong> : null}
        </span>
      ))}
    </>
  );
}

/**
 * Full-width verdict card (S5). Risk is conveyed by colour AND icon AND a word; TalkBack reads it in
 * order: risk, pattern, text, action. Focus moves to the heading when it appears.
 */
export function VerdictCard({ verdict, lang, s }: { verdict: Verdict; lang: AppLanguage; s: UiStrings }): ReactNode {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const st = STYLE[verdict.risk];

  useEffect(() => {
    headingRef.current?.focus();
  }, [verdict]);

  return (
    <article
      className={`animate-fade-up overflow-hidden rounded-[1.5rem] border-2 border-l-[10px] ${st.card} p-5 shadow-[0_20px_60px_-30px_rgb(0_0_0/0.9)]`}
      aria-labelledby="verdict-heading"
    >
      <h2 id="verdict-heading" ref={headingRef} tabIndex={-1} className="outline-none">
        <span className={`flex items-center gap-3 ${st.accent}`}>
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-black/40">
            <Icon name={st.icon} size={36} strokeWidth={2.4} />
          </span>
          <span className="text-[1.9rem] leading-none font-extrabold tracking-wide">
            <span aria-hidden="true">{st.emoji} </span>
            {s.riskWord[verdict.risk]}
          </span>
        </span>
        <span className="mt-3 block text-xl font-semibold text-white">{verdict.patternLabel[lang]}</span>
      </h2>

      <p className="mt-3 max-w-[32ch] text-xl leading-snug text-ink">{verdict.verdictText}</p>

      <p className="mt-4 inline-flex items-start gap-2 rounded-2xl bg-white px-4 py-3 text-lg font-extrabold text-black">
        <span aria-hidden="true">👉</span>
        <span>
          <span className="sr-only">{s.actionPrefix}: </span>
          {verdict.oneAction}
        </span>
      </p>

      <p className="mt-4 border-t border-white/15 pt-3 text-lg text-ink-muted">
        <With1930 text={LINE_1930[lang]} />
      </p>
    </article>
  );
}
