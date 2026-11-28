import type { AppLanguage } from '@/lib/schemas/common';

/** The parts of SpeechSynthesisVoice we rank on (plain objects in tests). */
export interface VoiceLike {
  name: string;
  lang: string;
  localService: boolean;
}

/**
 * Female voices that sound natural on common devices: Edge "Online (Natural)" voices, Google voices
 * in Chrome and Android, Apple voices on iPhone and Mac.
 */
const FEMALE =
  /female|swara|neerja|heera|kalpana|lekha|veena|aditi|raveena|priya|ananya|kajal|aria|jenny|sonia|libby|natasha|samantha|karen|moira|tessa|zira|susan|hazel|google हिन्दी|google us english/i;
const MALE =
  /\bmale\b|ravi|hemant|prabhat|madhur|rishi|aarav|kunal|david|mark|guy|ryan|daniel|alex|fred|george|james|thomas|rahul/i;
const NATURAL = /natural|neural|online|enhanced|premium|wavenet/i;

const WANTED: Record<'en' | 'hi', string[]> = {
  en: ['en-in', 'en-gb', 'en-us', 'en-au'],
  hi: ['hi-in'],
};

const norm = (l: string): string => l.toLowerCase().replace('_', '-');

/** Score a voice for a language; -Infinity when it cannot speak it at all. */
export function scoreVoice(v: VoiceLike, lang: AppLanguage): number {
  const family = lang === 'en' ? 'en' : 'hi';
  const l = norm(v.lang);
  const idx = WANTED[family].indexOf(l);
  let score: number;
  if (idx >= 0) score = 100 - idx * 8;
  else if (l.startsWith(family)) score = 50;
  else return -Infinity;

  if (NATURAL.test(v.name)) score += 45;
  if (/google/i.test(v.name)) score += 25;
  if (!v.localService) score += 10;
  if (FEMALE.test(v.name) && !/\bmale\b/i.test(v.name)) score += 30;
  else if (MALE.test(v.name)) score -= 60;
  return score;
}

/** Best-sounding voice for the language, preferring natural female voices; null if none fits. */
export function pickVoice<T extends VoiceLike>(voices: readonly T[], lang: AppLanguage): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const v of voices) {
    const s = scoreVoice(v, lang);
    if (s > bestScore) {
      best = v;
      bestScore = s;
    }
  }
  return bestScore === -Infinity ? null : best;
}

/**
 * Split long text into sentence-sized chunks. Several browsers cut an utterance off after ~15 s,
 * and shorter chunks also sound more natural with pauses between sentences.
 */
export function speechChunks(text: string, max = 180): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?।])\s+/)
    .filter(Boolean);
  const out: string[] = [];
  for (const s of sentences) {
    if (s.length <= max) {
      out.push(s);
      continue;
    }
    let rest = s;
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max);
      const at = cut > max / 2 ? cut : max;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}
