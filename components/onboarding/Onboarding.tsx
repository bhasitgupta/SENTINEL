'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppLanguage as AppLanguageSchema, type AppLanguage } from '@/lib/schemas/common';
import { LANGUAGE_NAMES } from '@/lib/i18n/strings';
import { useApp } from '@/components/providers/AppProvider';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { LogoMark } from '@/components/brand/Logo';

const ORDER: AppLanguage[] = ['hi', 'hinglish', 'en'];

/** हिन्दी · Hinglish · English segmented control (FR-03). */
export function LanguagePicker({ compact = false }: { compact?: boolean }): ReactNode {
  const { lang, setLang, s } = useApp();
  return (
    <div
      role="radiogroup"
      aria-label={s.languageLabel}
      className="grid grid-cols-3 gap-1 rounded-2xl border border-line-strong bg-black p-1"
    >
      {ORDER.map((l) => {
        const active = l === lang;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={active}
            lang={l === 'en' ? 'en' : 'hi'}
            onClick={() => setLang(AppLanguageSchema.parse(l))}
            className={[
              'rounded-xl font-semibold transition-colors',
              compact ? 'min-h-[2.8rem] px-1 text-base' : 'min-h-[3rem] px-1 text-base min-[420px]:text-lg',
              active ? 'bg-white text-black' : 'text-ink-muted hover:bg-surface-2 hover:text-white',
            ].join(' ')}
          >
            {LANGUAGE_NAMES[l]}
          </button>
        );
      })}
    </div>
  );
}

const ICONS = ['🎤', '🔒', '👨‍👩‍👧'];

/** First-visit consent (FR-01). The user must accept before using the app. */
export function ConsentSheet(): ReactNode {
  const { consented, acceptConsent, s } = useApp();
  return (
    <Sheet
      open={!consented}
      onClose={() => undefined}
      title={s.consentTitle}
      closeLabel={s.close}
      dismissible={false}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <LogoMark size={52} />
          <p className="text-lg font-semibold text-brand-100">AskFirst · {s.appLocal}</p>
        </div>
        <ul className="flex flex-col gap-3">
          {s.consentLines.map((line, i) => (
            <li key={i} className="flex items-start gap-3 rounded-2xl bg-black p-4 text-lg">
              <span aria-hidden="true" className="text-[1.5rem] leading-none">
                {ICONS[i]}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2">
          <p className="text-base text-ink-muted">{s.languageLabel}</p>
          <LanguagePicker />
        </div>
        <Button variant="primary" size="xl" icon="check" onClick={acceptConsent}>
          {s.consentAccept}
        </Button>
        <Link
          href="/privacy"
          className="mx-auto min-h-[2.8rem] content-center text-base text-ink-muted underline underline-offset-4 hover:text-white"
        >
          {s.privacyLink}
        </Link>
      </div>
    </Sheet>
  );
}
