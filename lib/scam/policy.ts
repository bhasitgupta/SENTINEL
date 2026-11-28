import type { AppLanguage, Source, Turn } from '@/lib/schemas/common';
import type { AnalyzeResponse, LLMOutput, LLMVerdict } from '@/lib/schemas/analyze';
import {
  CONFIRM_SUFFIX,
  GENERIC_READBACK,
  READBACK,
  SAFE_FOLLOW_UP,
  fill,
  ttsForm,
} from '@/lib/i18n/prompts';
import { formatInr } from './complaint';
import { fallbackDraft } from './fallback';
import { detectAlreadyPaid, extractAmount, type RuleResult } from './rules';
import { finalizeVerdict, isUnsafeAsk, maxRisk, templateVerdict, type VerdictDraft } from './verdict';

import { LOW_CONFIDENCE_FLOOR, MAX_CORRECTIONS, MAX_FOLLOW_UPS } from './constants';

export { LOW_CONFIDENCE_FLOOR, MAX_CORRECTIONS, MAX_FOLLOW_UPS };

export interface PolicyCtx {
  language: AppLanguage;
  turns: Turn[];
  followUpsAsked: number;
  correctionsAsked: number;
  readbackConfirmed: boolean;
  now: Date;
  source: Source;
}

function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

function withQuestion(text: string, lang: AppLanguage, form: 'display' | 'tts'): string {
  if (/[?？]\s*$/.test(text)) return text;
  const suffix = form === 'display' ? CONFIRM_SUFFIX[lang] : ttsForm(CONFIRM_SUFFIX, lang);
  return `${text} ${suffix}`;
}

/** One-sentence read-back built from extracted facts, used when the LLM skipped the confirm step. */
export function buildReadback(v: LLMVerdict | null, lang: AppLanguage): { say: string; tts: string } {
  if (!v || (!v.callerClaim && !v.amount)) {
    return { say: GENERIC_READBACK[lang], tts: ttsForm(GENERIC_READBACK, lang) };
  }
  const make = (l: AppLanguage): string => {
    const who = v.callerClaim ? clip(v.callerClaim, 60) : READBACK.unknownCaller[l];
    const what = v.amount
      ? fill(READBACK.askedFor[l], { amount: formatInr(v.amount) })
      : READBACK.contacted[l];
    const stop = l === 'hi' ? '।' : '.';
    return `${READBACK.intro[l]} ${who} ${what}${stop} ${CONFIRM_SUFFIX[l]}`;
  };
  return { say: make(lang), tts: make(lang === 'en' ? 'en' : 'hi') };
}

function verdictDraftFromLlm(v: LLMVerdict, llm: LLMOutput, rules: RuleResult, ctx: PolicyCtx): VerdictDraft {
  const lang = ctx.language;
  const userText = ctx.turns
    .filter((t) => t.role === 'user')
    .map((t) => t.text)
    .join(' ');

  // Rule 1: rules can only raise risk. Rule 2: low confidence is never "low".
  let risk = maxRisk(v.risk, rules.risk);
  if (v.risk === 'low' && v.confidence < LOW_CONFIDENCE_FLOOR) risk = maxRisk(risk, 'medium');

  let pattern = v.pattern;
  let verdictText = v.verdictText;
  let ttsText = llm.ttsText ?? llm.say ?? v.verdictText;
  let oneAction = v.oneAction;

  const riskChanged = risk !== v.risk;
  if (riskChanged) pattern = rules.topPattern ?? (pattern === 'likely_genuine' ? 'unknown' : pattern);
  if (risk !== 'low' && pattern === 'likely_genuine') pattern = 'unknown';

  if (riskChanged || isUnsafeAsk(verdictText) || isUnsafeAsk(ttsText)) {
    const t = templateVerdict(risk, pattern, lang);
    verdictText = t.say;
    ttsText = t.tts;
    oneAction = t.oneAction;
  }

  return {
    pattern,
    risk,
    verdictText,
    ttsText,
    oneAction,
    alreadyPaid: v.alreadyPaid || detectAlreadyPaid(userText),
    amount: v.amount ?? extractAmount(userText),
    paymentMethod: v.paymentMethod,
    callerClaim: v.callerClaim,
    callerContact: v.callerContact,
    summary: v.summary,
    confidence: v.confidence,
  };
}

/**
 * Server-side safety policy (SCAM_ENGINE §2-3). Enforces dialogue limits regardless of what the LLM
 * returned, and the non-negotiable risk rules. Pure function.
 */
export function applyPolicy(llm: LLMOutput, rules: RuleResult, ctx: PolicyCtx): AnalyzeResponse {
  const lang = ctx.language;
  const ruleHits = rules.hits.map((h) => h.id);
  const forceVerdict = ctx.readbackConfirmed || ctx.correctionsAsked >= MAX_CORRECTIONS;

  let step = llm.step;
  if (forceVerdict) step = 'verdict';
  else if (step === 'verdict')
    step = 'confirm'; // read-back always comes first
  else if (step === 'follow_up' && ctx.followUpsAsked >= MAX_FOLLOW_UPS) step = 'confirm';

  if (step === 'follow_up') {
    let say = llm.say;
    let tts = llm.ttsText ?? llm.say;
    if (isUnsafeAsk(say) || isUnsafeAsk(tts)) {
      say = SAFE_FOLLOW_UP[lang];
      tts = ttsForm(SAFE_FOLLOW_UP, lang);
    }
    return {
      step,
      say: clip(say, 300),
      ttsText: clip(tts, 400),
      followUpsAsked: ctx.followUpsAsked + 1,
      source: ctx.source,
    };
  }

  if (step === 'confirm') {
    let { say, tts } =
      llm.step === 'confirm'
        ? { say: llm.say, tts: llm.ttsText ?? llm.say }
        : buildReadback(llm.verdict, lang);
    if (isUnsafeAsk(say) || isUnsafeAsk(tts)) {
      say = GENERIC_READBACK[lang];
      tts = ttsForm(GENERIC_READBACK, lang);
    }
    return {
      step,
      say: withQuestion(clip(say, 300), lang, 'display'),
      ttsText: withQuestion(clip(tts, 400), lang, 'tts'),
      source: ctx.source,
    };
  }

  const fromLlm = llm.verdict !== null;
  const userText = ctx.turns
    .filter((t) => t.role === 'user')
    .map((t) => t.text)
    .join(' ');
  const draft =
    fromLlm && llm.verdict
      ? verdictDraftFromLlm(llm.verdict, llm, rules, ctx)
      : fallbackDraft(rules, lang, userText);

  return finalizeVerdict(draft, {
    language: lang,
    turns: ctx.turns,
    now: ctx.now,
    ruleHits,
    source: fromLlm ? ctx.source : 'rules',
  });
}
