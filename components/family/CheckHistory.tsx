'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { Risk } from '@/lib/schemas/common';
import type { CheckRow } from '@/lib/schemas/io';
import { api } from '@/lib/client/api';
import { clearLocalData } from '@/lib/client/device';
import { relativeTime } from '@/lib/client/format';
import { PATTERNS } from '@/lib/scam/patterns';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';

const CHIP: Record<Risk, string> = {
  high: 'bg-high-bg text-high border-high/70',
  medium: 'bg-med-bg text-med border-med/70',
  low: 'bg-low-bg text-low border-low/70',
};
const EMOJI: Record<Risk, string> = { high: '⛔', medium: '⚠️', low: '✅' };

/** "Pichli jaanch" list (FR-72), newest first. Shows a polite message when storage is down. */
export function CheckHistory(): ReactNode {
  const { s, lang } = useApp();
  const [items, setItems] = useState<CheckRow[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .listChecks()
      .then((r) => alive && setItems(r.items))
      .catch(() => alive && setUnavailable(true));
    return () => {
      alive = false;
    };
  }, []);

  if (unavailable)
    return (
      <p className="rounded-2xl border border-line bg-surface p-4 text-lg text-ink-muted">
        {s.dbUnavailable}
      </p>
    );
  if (!items) return <p className="text-lg text-ink-muted">{s.loading}</p>;
  if (items.length === 0)
    return (
      <p className="rounded-2xl border border-line bg-surface p-4 text-lg text-ink-muted">{s.historyEmpty}</p>
    );

  return (
    <ul className="flex flex-col gap-3">
      {items.map((c) => (
        <li key={c.id} className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-3 text-base font-extrabold ${CHIP[c.risk]}`}
            >
              <span aria-hidden="true">{EMOJI[c.risk]}</span>
              {s.riskWord[c.risk]}
            </span>
            <time dateTime={c.createdAt} className="text-base text-ink-muted">
              {relativeTime(c.createdAt, lang)}
            </time>
          </div>
          <p className="mt-2 text-lg font-semibold">{PATTERNS[c.pattern].label[lang]}</p>
          {c.summary ? <p className="mt-1 text-base text-ink-muted">{c.summary}</p> : null}
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-base text-ink-faint">
            {c.familyAlerted ? (
              <span className="inline-flex items-center gap-1">
                <Icon name="chat" size={18} /> {s.familyAlerted}
              </span>
            ) : null}
            {c.helpful !== null ? (
              <span className="inline-flex items-center gap-1">
                <Icon name={c.helpful ? 'thumbUp' : 'thumbDown'} size={18} />{' '}
                {c.helpful ? s.helpfulYes : s.helpfulNo}
              </span>
            ) : null}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** "Mera data mitayein": server delete + local clear, behind an explicit confirm. */
export function DeleteData(): ReactNode {
  const { s } = useApp();
  const [state, setState] = useState<'idle' | 'confirm' | 'done'>('idle');
  if (state === 'done') {
    return (
      <p role="status" className="text-lg font-semibold text-low">
        {s.deleted}
      </p>
    );
  }
  if (state === 'confirm') {
    return (
      <div
        className="flex flex-col gap-3 rounded-2xl border-2 border-high/60 bg-high-bg p-4"
        role="alertdialog"
        aria-label={s.deleteData}
      >
        <p className="text-lg">{s.deleteConfirm}</p>
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="danger"
            icon="trash"
            onClick={() => {
              void api
                .deleteFamily()
                .catch(() => undefined)
                .finally(() => {
                  clearLocalData();
                  setState('done');
                  window.setTimeout(() => window.location.assign('/'), 1200);
                });
            }}
          >
            {s.deleteData}
          </Button>
          <Button variant="outline" onClick={() => setState('idle')}>
            {s.back}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <Button variant="danger" icon="trash" onClick={() => setState('confirm')}>
      {s.deleteData}
    </Button>
  );
}
