import type { AppLanguage } from '@/lib/schemas/common';

/** Common Roman-Hindi function words: enough of them means Hinglish, not English. */
const HINGLISH_WORDS =
  /\b(hai|hain|nahi|nahin|kya|kyun|mera|meri|mere|mujhe|maine|unhone|usne|ne|ko|ki|ka|ke|mein|aur|bola|boli|bole|diya|diye|paise|paisa|karo|karna|kiya|hoon|hun|tha|thi|wala|wale|bhejo|bhej|abhi|kal|aaj|beta|beti|haan|ji)\b/gi;

const DEVANAGARI = /[ऀ-ॿ]/g;
const LETTER = /\p{L}/gu;

/**
 * Which app language the person actually spoke, from the transcript script and the STT engine's
 * detected language (Whisper names like "english"/"hindi", or Sarvam codes like "en-IN").
 * Returns null when it cannot tell.
 */
export function spokenLanguage(transcript: string, detected: string | null): AppLanguage | null {
  const text = transcript.trim();
  if (!text) return null;
  const letters = (text.match(LETTER) ?? []).length || 1;
  const deva = (text.match(DEVANAGARI) ?? []).length;
  if (deva / letters > 0.3) return 'hi';

  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const hindiWords = (text.match(HINGLISH_WORDS) ?? []).length / words;
  const d = (detected ?? '').toLowerCase();
  if (d.startsWith('hi')) return 'hinglish';
  if (d.startsWith('en')) return hindiWords >= 0.15 ? 'hinglish' : 'en';
  if (hindiWords >= 0.15) return 'hinglish';
  return null;
}

/**
 * Should the conversation switch language to match the speaker? Only across the English /
 * Hindi-family line: Hindi vs Hinglish stays the user's own choice.
 */
export function languageToFollow(current: AppLanguage, spoken: AppLanguage | null): AppLanguage | null {
  if (!spoken || spoken === current) return null;
  const currentIsEnglish = current === 'en';
  const spokenIsEnglish = spoken === 'en';
  return currentIsEnglish === spokenIsEnglish ? null : spoken;
}
