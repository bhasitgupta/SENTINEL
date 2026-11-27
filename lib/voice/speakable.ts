import type { AppLanguage } from '@/lib/schemas/common';
import { digitsToWords, numberToWords, type NumberScript } from './numberWords';

const DEVANAGARI = /[ऀ-ॿ]/;

const RUPEES: Record<NumberScript, string> = { roman: 'rupaye', deva: 'रुपये', en: 'rupees' };

function scriptFor(text: string, lang: AppLanguage): NumberScript {
  if (DEVANAGARI.test(text)) return 'deva';
  return lang === 'en' ? 'en' : 'roman';
}

/**
 * Prepares text for the TTS voice only (the screen keeps digits): strips emojis and markdown,
 * says ₹ amounts in words and reads the 1930 helpline digit by digit.
 */
export function toSpeakable(text: string, lang: AppLanguage): string {
  const script = scriptFor(text, lang);
  return text
    .replace(/\p{Extended_Pictographic}|️|‍/gu, '')
    .replace(/[*_#`~>|]/g, '')
    .replace(/(?:₹|\bRs\.?|\bINR)\s?(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?/gi, (_, num: string) => {
      const n = Number(num.replace(/,/g, ''));
      return `${numberToWords(n, script)} ${RUPEES[script]}`;
    })
    .replace(/(?<!\d)(?:1930|१९३०)(?!\d)/g, () => digitsToWords('1930', script))
    .replace(/\s+/g, ' ')
    .trim();
}
