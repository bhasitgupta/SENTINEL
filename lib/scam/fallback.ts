import type { AppLanguage, Risk, Turn } from '@/lib/schemas/common';
import type { VerdictResponse } from '@/lib/schemas/analyze';
import { FIXED_PROMPTS, ttsForm } from '@/lib/i18n/prompts';
import { PATTERNS } from './patterns';
import { detectAlreadyPaid, extractAmount, type RuleResult } from './rules';
import { finalizeVerdict, templateVerdict, type VerdictDraft } from './verdict';

/** Pure: no I/O, no secrets. Used when the LLM is unavailable (FR-36, SCAM_ENGINE §5). */

const METHODS: ReadonlyArray<readonly [RegExp, string]> = [
  [/phone ?pe|फ़ोनपे|फोनपे/i, 'UPI (PhonePe)'],
  [/g ?pay|google pay/i, 'UPI (Google Pay)'],
  [/paytm|पेटीएम/i, 'UPI (Paytm)'],
  [/\bupi\b|यूपीआई/i, 'UPI'],
  [/neft|imps|rtgs|bank transfer|net ?banking/i, 'Bank transfer'],
  [/gift ?card/i, 'Gift card'],
  [/\bcash\b|नकद/i, 'Cash'],
];

export function detectPaymentMethod(text: string): string | null {
  for (const [re, name] of METHODS) if (re.test(text)) return name;
  return null;
}

export function fallbackDraft(rules: RuleResult, lang: AppLanguage, userText: string): VerdictDraft {
  // Never "low" without the LLM: no opinion from rules still means "be careful".
  const risk: Risk = rules.risk === 'high' ? 'high' : 'medium';
  const pattern = rules.topPattern && rules.topPattern !== 'likely_genuine' ? rules.topPattern : 'unknown';
  const t =
    pattern === 'unknown' && risk === 'medium'
      ? {
          say: FIXED_PROMPTS.unsure_default[lang],
          tts: ttsForm(FIXED_PROMPTS.unsure_default, lang),
          oneAction: PATTERNS.unknown.action[lang],
        }
      : templateVerdict(risk, pattern, lang);

  return {
    pattern,
    risk,
    verdictText: t.say,
    ttsText: t.tts,
    oneAction: t.oneAction,
    alreadyPaid: detectAlreadyPaid(userText),
    amount: extractAmount(userText),
    paymentMethod: detectPaymentMethod(userText),
    callerClaim: null,
    callerContact: null,
    // English, neutral, no user words (it may be stored).
    summary: `Automatic rule check flagged: ${PATTERNS[pattern].label.en}.`,
    confidence: 0.5,
  };
}

export function buildFallbackVerdict(
  rules: RuleResult,
  ctx: { language: AppLanguage; turns: Turn[]; now: Date },
): VerdictResponse {
  const userText = ctx.turns
    .filter((t) => t.role === 'user')
    .map((t) => t.text)
    .join(' ');
  return finalizeVerdict(fallbackDraft(rules, ctx.language, userText), {
    ...ctx,
    ruleHits: rules.hits.map((h) => h.id),
    source: 'rules',
  });
}
