/**
 * Yes/no detection for the read-back confirmation (SCAM_ENGINE §4). Isomorphic and pure.
 * "No" is checked first, anywhere in the first 5 words, so "ji nahi" and "haan... nahi galat" are no.
 */
const NO_WORDS = new Set([
  'nahi',
  'nahin',
  'nai',
  'na',
  'naa',
  'galat',
  'no',
  'nope',
  'wrong',
  'not',
  'नहीं',
  'नही',
  'ना',
  'गलत',
  'ग़लत',
]);

const YES_FIRST = new Set([
  'haan',
  'han',
  'ha',
  'haa',
  'haanji',
  'ji',
  'jee',
  'sahi',
  'theek',
  'thik',
  'bilkul',
  'yes',
  'yeah',
  'yep',
  'correct',
  'right',
  'ok',
  'okay',
  'हाँ',
  'हां',
  'हा',
  'जी',
  'सही',
  'ठीक',
  'बिल्कुल',
]);

export type YesNo = 'yes' | 'no' | 'unknown';

function tokens(text: string): string[] {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function classifyYesNo(text: string): YesNo {
  const words = tokens(text ?? '');
  if (words.length === 0) return 'unknown';
  if (words.slice(0, 5).some((w) => NO_WORDS.has(w))) return 'no';
  const first = words[0];
  if (first && YES_FIRST.has(first)) return 'yes';
  return 'unknown';
}
