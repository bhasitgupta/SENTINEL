import type { Complaint, Verdict } from '@/lib/schemas/analyze';
import type { Turn } from '@/lib/schemas/common';

const MAX_CHARS = 1200;

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function formatIst(now: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);
}

function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/**
 * Ready-to-paste complaint summary for 1930 / cybercrime.gov.in (SCAM_ENGINE §6). English because
 * the portal form is English, with a Hindi heading. Null fields are omitted. Pure function.
 */
export function buildComplaint(verdict: Verdict, turns: Turn[], now: Date): Complaint {
  const fields: Record<string, string> = {};
  fields['Date & time'] = formatIst(now);
  fields['Type'] = `Impersonation / fraud – ${verdict.patternLabel.en}`;
  if (verdict.callerClaim) fields['Caller claimed to be'] = clip(verdict.callerClaim, 80);
  if (verdict.callerContact)
    fields['Caller number / ID'] = `${clip(verdict.callerContact, 60)} (as told by victim)`;
  if (verdict.amount) {
    const via = verdict.paymentMethod ? ` via ${clip(verdict.paymentMethod, 40)}` : '';
    fields['Amount lost'] = `${formatInr(verdict.amount)}${via}`;
  } else if (verdict.paymentMethod) {
    fields['Payment method'] = clip(verdict.paymentMethod, 40);
  }

  const firstUser = turns.find((t) => t.role === 'user')?.text ?? '';
  const happened = verdict.summary || firstUser;
  if (happened) fields['What happened'] = clip(happened, 500);
  fields['Action taken'] = 'Calling the 1930 helpline and reporting on cybercrime.gov.in.';

  const lines = [
    'Shikayat ka saar / Complaint summary',
    ...Object.entries(fields).map(([k, v]) => `${k}: ${v}`),
  ];
  const text = lines.join('\n');
  return { text: text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS - 1)}…` : text, fields };
}
