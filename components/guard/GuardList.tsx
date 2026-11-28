import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { GuardCopy } from '@/lib/i18n/guard';
import type { GuardAlert } from '@/lib/native/guard';

const STYLE = {
  high: 'border-high bg-high-bg text-high',
  medium: 'border-med bg-med-bg text-med',
  none: 'border-line-strong bg-surface text-ink-muted',
} as const;

/** Flagged messages / calls with reasons (icon + word + colour) and an "Ask Sentinel" button. */
export function GuardList({
  items,
  copy,
  onAsk,
}: {
  items: GuardAlert[];
  copy: GuardCopy;
  onAsk: (text: string) => void;
}): ReactNode {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((a, i) => (
        <li key={`${a.time}-${i}`} className={`rounded-[1.25rem] border-2 border-l-8 p-4 ${STYLE[a.level]}`}>
          <p className="flex flex-wrap items-center gap-2 text-base font-extrabold">
            <Icon name={a.level === 'high' ? 'alert' : 'info'} size={20} />
            {copy.level[a.level]} · {copy.from[a.type]} {a.from}
            <span className="ml-auto text-base font-semibold text-ink-faint">
              {new Date(a.time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
          </p>
          {a.snippet ? <p className="mt-2 text-lg text-ink">{a.snippet}</p> : null}
          {a.reasons.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2" aria-label={copy.level[a.level]}>
              {a.reasons.map((r) => (
                <li
                  key={r}
                  className="rounded-full border border-white/15 bg-black/30 px-3 text-base text-ink-muted"
                >
                  {copy.reasons[r] ?? r}
                </li>
              ))}
            </ul>
          ) : null}
          {a.type === 'sms' && a.snippet ? (
            <Button variant="outline" icon="mic" className="mt-3" onClick={() => onAsk(a.snippet)}>
              {copy.check}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
