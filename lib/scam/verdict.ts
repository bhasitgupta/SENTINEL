import type { AppLanguage, PatternId, Risk, Source, Turn } from '@/lib/schemas/common';
import type { Verdict, VerdictResponse } from '@/lib/schemas/analyze';
import { LINE_1930, PRAISE, RISK_INTRO, SCAM_SIGNS, fill, ttsForm, type Tri } from '@/lib/i18n/prompts';
import { PATTERNS } from './patterns';
import { buildComplaint } from './complaint';

/** Pure verdict helpers shared by the policy, the rule fallback and the demo scenarios. */

export interface VerdictDraft {
  pattern: PatternId;
  risk: Risk;
  verdictText: string;
  ttsText: string;
  oneAction: string;
  alreadyPaid: boolean;
  amount: number | null;
  paymentMethod: string | null;
  callerClaim: string | null;
  callerContact: string | null;
  summary: string;
  confidence: number;
}

export interface FinalizeCtx {
  language: AppLanguage;
  turns: Turn[];
  now: Date;
  ruleHits: string[];
  source: Source;
}

const RISK_ORDER: Record<Risk, number> = { low: 0, medium: 1, high: 2 };

export function maxRisk(a: Risk | null | undefined, b: Risk | null | undefined): Risk {
  const x = a ?? 'low';
  const y = b ?? 'low';
  return RISK_ORDER[x] >= RISK_ORDER[y] ? x : y;
}

function pick(t: Tri, lang: AppLanguage): string {
  return t[lang];
}

/** Templated verdict text for a risk + pattern, in display and TTS form. */
export function templateVerdict(
  risk: Risk,
  pattern: PatternId,
  lang: AppLanguage,
): { say: string; tts: string; oneAction: string } {
  const p = PATTERNS[pattern];
  const build = (l: AppLanguage): string => {
    const label = l === 'en' ? p.label.en : l === 'hi' ? p.label.hi : p.label.hinglish;
    // "unknown" has no meaningful scam name, so it gets a generic intro instead of "Yeh <label> lagta hai".
    const intro =
      pattern === 'unknown'
        ? (risk === 'high' ? SCAM_SIGNS : RISK_INTRO.medium)[l]
        : fill(RISK_INTRO[risk][l], { label });
    const stop = l === 'hi' ? '।' : '.';
    return `${intro} ${p.keyLine[l]} ${p.action[l]}${stop}`;
  };
  return { say: build(lang), tts: build(lang === 'en' ? 'en' : 'hi'), oneAction: pick(p.action, lang) };
}

const MENTIONS_1930 = /1930|१९३०|ek nau teen|one nine three/i;

/** Remove any sentence that already mentions 1930, so the app's line appears exactly once. */
export function strip1930(text: string): string {
  return text
    .split(/(?<=[.!?।])\s+/)
    .filter((s) => !MENTIONS_1930.test(s))
    .join(' ')
    .trim();
}

export function line1930(lang: AppLanguage, form: 'display' | 'tts'): string {
  return form === 'display' ? LINE_1930[lang] : ttsForm(LINE_1930, lang);
}

export function ensureEndsWith1930(text: string, lang: AppLanguage, form: 'display' | 'tts'): string {
  const body = strip1930(text);
  const line = line1930(lang, form);
  return body ? `${body} ${line}` : line;
}

const SENSITIVE =
  /\b(?:otp|pin|mpin|cvv|password|passcode|aadhaa?r|account number|card number|khata number)\b|ओटीपी|पिन|पासवर्ड|आधार|खाता संख्या/i;
// "na" is deliberately excluded: in Hinglish it is often a softener ("bataiye na"), not a negation.
const NEGATION = /\b(?:mat|nahi|nahin|never|don'?t|do not|not|kabhi)\b|मत|नहीं|कभी/i;
const ASK =
  /\b(?:batayein|bataiye|batao|bataye|bata dijiye|boliye|bolo|share karein|share kijiye|bhejiye|bhejo|dijiye|likhiye|daaliye|tell me|give me|enter|provide|kya hai|what is|what's)\b|बताइए|बताएं|बताओ|बोलिए|भेजिए|दीजिए|लिखिए|क्या है/i;

/** True if any sentence asks the user FOR sensitive data (rule 4: never ask for OTP/PIN/etc). */
export function isUnsafeAsk(text: string): boolean {
  return text
    .split(/(?<=[.!?।])\s+/)
    .some((s) => SENSITIVE.test(s) && ASK.test(s) && !NEGATION.test(s));
}

function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

/** Summary is stored in the DB: mask long digit runs (phones, accounts, UPI refs). */
export function sanitizeSummary(s: string): string {
  return clip(s.replace(/\+?\d[\d\s-]{5,}\d/g, '[number]').replace(/[\w.-]+@[\w.-]+/g, '[id]'), 300);
}

/** Turn a draft into the final API verdict: 1930 line, praise, labels, complaint. */
export function finalizeVerdict(d: VerdictDraft, ctx: FinalizeCtx): VerdictResponse {
  const lang = ctx.language;
  const verdictText = clip(strip1930(d.verdictText), 450);
  const tts = clip(strip1930(d.ttsText || d.verdictText), 450);
  const praise = d.risk === 'high' && !d.alreadyPaid;

  const say = ensureEndsWith1930(praise ? `${verdictText} ${PRAISE[lang]}` : verdictText, lang, 'display');
  const ttsText = ensureEndsWith1930(praise ? `${tts} ${ttsForm(PRAISE, lang)}` : tts, lang, 'tts');

  const verdict: Verdict = {
    pattern: d.pattern,
    patternLabel: PATTERNS[d.pattern].label,
    risk: d.risk,
    verdictText,
    oneAction: clip(d.oneAction || PATTERNS[d.pattern].action[lang], 80),
    alreadyPaid: d.alreadyPaid,
    amount: d.amount && Number.isFinite(d.amount) && d.amount > 0 ? Math.round(d.amount) : null,
    paymentMethod: d.paymentMethod ? clip(d.paymentMethod, 60) : null,
    callerClaim: d.callerClaim ? clip(d.callerClaim, 80) : null,
    callerContact: d.callerContact ? clip(d.callerContact, 60) : null,
    summary: sanitizeSummary(d.summary),
    confidence: Math.min(1, Math.max(0, d.confidence)),
  };

  return {
    step: 'verdict',
    say,
    ttsText,
    verdict,
    complaint: d.alreadyPaid ? buildComplaint(verdict, ctx.turns, ctx.now) : null,
    ruleHits: ctx.ruleHits,
    source: ctx.source,
  };
}
