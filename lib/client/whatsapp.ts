import type { AppLanguage } from '@/lib/schemas/common';
import type { Verdict } from '@/lib/schemas/analyze';
import type { Contact } from '@/lib/schemas/family';
import { t } from '@/lib/i18n/strings';

/** wa.me link with a prefilled family alert (UI_UX_SPEC §4). The user taps send themselves. */
export function buildFamilyAlertUrl(
  contact: Pick<Contact, 'phone'>,
  verdict: Pick<Verdict, 'risk' | 'patternLabel' | 'summary' | 'alreadyPaid'>,
  lang: AppLanguage,
  userName: string,
): string {
  const s = t(lang);
  const msg = [
    `⚠️ ${s.waTitle}`,
    s.waLine1
      .replace('{name}', userName.trim() || s.waDefaultName)
      .replace('{riskWord}', s.riskWord[verdict.risk]),
    `${s.waType}: ${verdict.patternLabel[lang]}`,
    `${s.waWhat}: ${verdict.summary || '-'}`,
    `${s.waPaid}: ${verdict.alreadyPaid ? s.yes : s.no}`,
    s.waPlease,
  ].join('\n');
  const phone = contact.phone.replace(/\D/g, '');
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}
