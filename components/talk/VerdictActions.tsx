'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import type { AppLanguage } from '@/lib/schemas/common';
import type { Verdict } from '@/lib/schemas/analyze';
import type { FamilyDto } from '@/lib/schemas/family';
import { fmt, type UiStrings } from '@/lib/i18n/strings';
import { buildFamilyAlertUrl } from '@/lib/client/whatsapp';
import { Button, LinkButton, buttonClass } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';

/** Call family · WhatsApp family · I already paid (FR-51, FR-53). Max 3 primary actions. */
export function VerdictActions({
  verdict,
  family,
  lang,
  s,
  familyAlerted,
  onAlerted,
  onPaid,
}: {
  verdict: Verdict;
  family: FamilyDto;
  lang: AppLanguage;
  s: UiStrings;
  familyAlerted: boolean;
  onAlerted: () => void;
  onPaid: () => void;
}): ReactNode {
  const contact = family.contacts[0];
  const who = contact ? (contact.relation ? `${contact.name} (${contact.relation})` : contact.name) : '';

  return (
    <div className="flex flex-col gap-3">
      {contact ? (
        <LinkButton href={`tel:${contact.phone}`} variant="primary" size="xl" icon="phone">
          {fmt(s.callContact, { name: who })}
        </LinkButton>
      ) : (
        <Link href="/family" className={buttonClass('primary', 'xl')}>
          <Icon name="phone" size={30} />
          <span>{s.callFamilyGeneric}</span>
        </Link>
      )}

      {contact ? (
        <LinkButton
          href={buildFamilyAlertUrl(contact, verdict, lang, family.profile?.name ?? '')}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onAlerted}
          variant="brand"
          size="lg"
          icon={familyAlerted ? 'check' : 'chat'}
        >
          {familyAlerted ? s.familyAlerted : s.alertFamily}
        </LinkButton>
      ) : (
        <Link href="/family" className={buttonClass('brand', 'lg')}>
          <Icon name="chat" size={26} />
          <span>{s.alertFamily}</span>
        </Link>
      )}

      <Button variant="danger" size="lg" icon="money" onClick={onPaid}>
        {s.alreadyPaid}
      </Button>
    </div>
  );
}

/** "Kya yeh madadgaar tha?" shown 3 s after the verdict (FR-54). */
export function FeedbackPrompt({
  s,
  value,
  onAnswer,
}: {
  s: UiStrings;
  value: boolean | null;
  onAnswer: (helpful: boolean) => void;
}): ReactNode {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setShow(true), 3000);
    return () => window.clearTimeout(id);
  }, []);
  if (!show) return null;
  return (
    <div
      className="animate-fade-up rounded-2xl border border-line bg-surface p-4"
      role="group"
      aria-label={s.feedbackQ}
    >
      {value === null ? (
        <>
          <p className="mb-3 text-lg font-semibold">{s.feedbackQ}</p>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" icon="thumbUp" onClick={() => onAnswer(true)}>
              {s.feedbackYes}
            </Button>
            <Button variant="outline" icon="thumbDown" onClick={() => onAnswer(false)}>
              {s.feedbackNo}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-lg font-semibold" role="status">
          {s.feedbackThanks}
        </p>
      )}
    </div>
  );
}
