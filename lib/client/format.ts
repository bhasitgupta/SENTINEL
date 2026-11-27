import type { AppLanguage } from '@/lib/schemas/common';

export function formatInr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

const REL: Record<AppLanguage, { now: string; min: string; hour: string; day: string }> = {
  hinglish: { now: 'abhi', min: '{n} minute pehle', hour: '{n} ghante pehle', day: '{n} din pehle' },
  hi: { now: 'अभी', min: '{n} मिनट पहले', hour: '{n} घंटे पहले', day: '{n} दिन पहले' },
  en: { now: 'just now', min: '{n} min ago', hour: '{n} h ago', day: '{n} days ago' },
};

export function relativeTime(iso: string, lang: AppLanguage, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const m = Math.floor(diff / 60_000);
  const r = REL[lang];
  if (m < 1) return r.now;
  if (m < 60) return r.min.replace('{n}', String(m));
  const h = Math.floor(m / 60);
  if (h < 24) return r.hour.replace('{n}', String(h));
  return r.day.replace('{n}', String(Math.floor(h / 24)));
}
