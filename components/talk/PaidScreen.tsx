'use client';

import { useMemo, useState, type ReactNode } from 'react';
import type { Turn } from '@/lib/schemas/common';
import type { Complaint, Verdict } from '@/lib/schemas/analyze';
import type { UiStrings } from '@/lib/i18n/strings';
import { buildComplaint } from '@/lib/scam/complaint';
import { Button, LinkButton } from '@/components/ui/Button';

/** "Already paid" screen (S6, FR-60..62): giant 1930 call, steps, ready complaint. */
export function PaidScreen({
  verdict,
  complaint,
  turns,
  s,
  onBack,
}: {
  verdict: Verdict;
  complaint: Complaint | null;
  turns: Turn[];
  s: UiStrings;
  onBack: () => void;
}): ReactNode {
  const [copied, setCopied] = useState(false);
  const text = useMemo(
    () => (complaint ?? buildComplaint({ ...verdict, alreadyPaid: true }, turns, new Date())).text,
    [complaint, verdict, turns],
  );

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.getElementById('complaint-text');
      if (ta instanceof HTMLTextAreaElement) {
        ta.select();
        document.execCommand('copy');
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 3000);
  };

  return (
    <section className="flex animate-fade-up flex-col gap-5" aria-labelledby="paid-heading">
      <h2 id="paid-heading" className="display text-[2rem] text-high">
        {s.paidTitle}
      </h2>

      <LinkButton
        href="tel:1930"
        variant="primary"
        size="xl"
        icon="phone"
        className="min-h-[5rem] text-[1.5rem] font-extrabold"
      >
        {s.call1930}
      </LinkButton>

      <ol className="flex flex-col gap-3">
        {s.paidSteps.map((step, i) => (
          <li key={i} className="flex gap-3 rounded-2xl border border-line bg-surface p-4 text-lg">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-full bg-brand font-extrabold"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="rounded-2xl border border-line-strong bg-surface p-4">
        <h3 className="mb-2 text-lg font-extrabold">{s.complaintTitle}</h3>
        <textarea
          id="complaint-text"
          readOnly
          value={text}
          rows={9}
          data-lenis-prevent
          className="w-full resize-none rounded-xl border border-line bg-black p-3 text-base leading-relaxed text-ink"
          aria-label={s.complaintTitle}
        />
        <div className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <Button variant="brand" icon={copied ? 'check' : 'copy'} onClick={() => void copy()}>
            {copied ? s.copied : s.copy}
          </Button>
          <LinkButton
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            variant="outline"
            icon="external"
          >
            {s.openPortal}
          </LinkButton>
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {copied ? s.copied : ''}
        </p>
      </div>

      <Button variant="ghost" icon="back" onClick={onBack}>
        {s.back}
      </Button>
    </section>
  );
}
