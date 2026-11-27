'use client';

import { useState, type ReactNode } from 'react';
import type { AppLanguage, DemoScenarioId } from '@/lib/schemas/common';
import type { UiStrings } from '@/lib/i18n/strings';
import { SCENARIOS } from '@/lib/demo/scenarios';
import { MAX_TURN_CHARS } from '@/lib/schemas/common';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';

/** Keyboard fallback (FR-90): typed text enters the same analyze flow. */
export function KeyboardSheet({
  open,
  onClose,
  onSubmit,
  s,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (text: string) => void;
  s: UiStrings;
}): ReactNode {
  const [text, setText] = useState('');
  const clean = text.trim();
  return (
    <Sheet open={open} onClose={onClose} title={s.keyboardTitle} closeLabel={s.close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!clean) return;
          onSubmit(clean);
          setText('');
          onClose();
        }}
        className="flex flex-col gap-4"
      >
        <label htmlFor="kb-text" className="text-base text-ink-muted">
          {s.keyboardHint}
        </label>
        <textarea
          id="kb-text"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_TURN_CHARS))}
          placeholder={s.keyboardPlaceholder}
          rows={5}
          maxLength={MAX_TURN_CHARS}
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-2xl border-2 border-line-strong bg-black p-4 text-lg text-white placeholder:text-ink-faint focus:border-brand-300"
        />
        <Button type="submit" variant="brand" size="lg" disabled={!clean}>
          {s.send}
        </Button>
      </form>
    </Sheet>
  );
}

/** Demo mode (FR-80): sample scenarios that work without a mic. */
export function SampleSheet({
  open,
  onClose,
  onPick,
  lang,
  s,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (id: DemoScenarioId) => void;
  lang: AppLanguage;
  s: UiStrings;
}): ReactNode {
  return (
    <Sheet open={open} onClose={onClose} title={s.sampleTitle} closeLabel={s.close}>
      <p className="mb-4 text-base text-ink-muted">{s.sampleSub}</p>
      <ul className="flex flex-col gap-3">
        {SCENARIOS.map((sc) => (
          <li key={sc.id}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onPick(sc.id);
              }}
              className="flex min-h-[3.6rem] w-full items-center gap-4 rounded-2xl border-2 border-line-strong bg-black p-4 text-left transition-colors hover:border-brand-300 hover:bg-surface-2"
            >
              <span className="text-[1.8rem]" aria-hidden="true">
                {sc.icon}
              </span>
              <span className="flex flex-col">
                <span className="text-lg font-extrabold">{sc.title[lang]}</span>
                <span className="text-base text-ink-muted">{sc.blurb[lang]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
