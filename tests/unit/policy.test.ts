import { describe, expect, it } from 'vitest';
import { applyPolicy, type PolicyCtx } from '@/lib/scam/policy';
import { evaluateRules } from '@/lib/scam/rules';
import { LINE_1930 } from '@/lib/i18n/prompts';
import type { LLMOutput, LLMVerdict } from '@/lib/schemas/analyze';
import type { AppLanguage, Risk, Turn } from '@/lib/schemas/common';

const NOW = new Date('2026-11-27T10:45:00Z');

function ctx(over: Partial<PolicyCtx> = {}, text = 'kuch hua'): PolicyCtx {
  const turns: Turn[] = [{ role: 'user', text }];
  return {
    language: 'hinglish',
    turns,
    followUpsAsked: 0,
    correctionsAsked: 0,
    readbackConfirmed: true,
    now: NOW,
    source: 'llm',
    ...over,
  };
}

function verdictOut(risk: Risk, confidence: number, over: Partial<LLMVerdict> = {}): LLMOutput {
  return {
    step: 'verdict',
    say: 'LLM verdict text. Paise mat bhejiye.',
    ttsText: 'एलएलएम फ़ैसला।',
    verdict: {
      pattern: risk === 'low' ? 'likely_genuine' : 'unknown',
      risk,
      verdictText: 'LLM verdict text. Paise mat bhejiye.',
      oneAction: 'Ruk jaiye',
      alreadyPaid: false,
      amount: null,
      paymentMethod: null,
      callerClaim: null,
      callerContact: null,
      summary: 'Neutral summary.',
      confidence,
      ...over,
    },
  };
}

const count = (h: string, n: string): number => h.split(n).length - 1;

describe('applyPolicy (TEST_PLAN P1–P9)', () => {
  it('P1: LLM low/0.9 + rules high → high, templated for the rule pattern', () => {
    const c = ctx({}, 'bank wale ne OTP maanga');
    const r = applyPolicy(verdictOut('low', 0.9), evaluateRules('bank wale ne OTP maanga'), c);
    expect(r.step).toBe('verdict');
    if (r.step !== 'verdict') return;
    expect(r.verdict.risk).toBe('high');
    expect(r.verdict.pattern).toBe('otp_pin_request');
    expect(r.verdict.verdictText).toContain('OTP ya PIN');
  });

  it('P2: LLM low/0.5 + no rules → medium', () => {
    const r = applyPolicy(verdictOut('low', 0.5), evaluateRules('kuch hua'), ctx());
    expect(r.step === 'verdict' && r.verdict.risk).toBe('medium');
    expect(r.step === 'verdict' && r.verdict.pattern).toBe('unknown');
  });

  it('P3: LLM high/0.9 + no rules → high, LLM text kept', () => {
    const r = applyPolicy(verdictOut('high', 0.9), evaluateRules('kuch hua'), ctx());
    expect(r.step === 'verdict' && r.verdict.risk).toBe('high');
    expect(r.step === 'verdict' && r.verdict.verdictText).toBe('LLM verdict text. Paise mat bhejiye.');
  });

  it('P4: LLM medium/0.8 + rules high → high', () => {
    const t = 'AnyDesk download karne ko bola';
    const r = applyPolicy(verdictOut('medium', 0.8), evaluateRules(t), ctx({}, t));
    expect(r.step === 'verdict' && r.verdict.risk).toBe('high');
  });

  it.each<[AppLanguage, Risk]>([
    ['hinglish', 'high'],
    ['hi', 'medium'],
    ['en', 'low'],
  ])('P5: say and ttsText end with the 1930 line exactly once (%s, %s)', (lang, risk) => {
    const out = verdictOut(risk, 0.95, { verdictText: 'Shak ho toh 1930 par call karein. Theek hai.' });
    const r = applyPolicy(out, evaluateRules('kuch hua'), ctx({ language: lang }));
    expect(r.say.endsWith(LINE_1930[lang])).toBe(true);
    expect(count(r.say, '1930')).toBe(1);
    expect(count(r.ttsText, '1930')).toBe(1);
  });

  it('P6: follow_up when followUpsAsked=2 → confirm', () => {
    const out: LLMOutput = { step: 'follow_up', say: 'Aur kya bola?', verdict: null };
    const r = applyPolicy(out, evaluateRules('x'), ctx({ followUpsAsked: 2, readbackConfirmed: false }));
    expect(r.step).toBe('confirm');
    expect(r.say.trim().endsWith('?')).toBe(true);
  });

  it('P7: verdict before read-back → confirm with read-back of facts', () => {
    const out = verdictOut('high', 0.9, { callerClaim: 'CBI officer', amount: 50000 });
    const r = applyPolicy(out, evaluateRules('x'), ctx({ readbackConfirmed: false, followUpsAsked: 1 }));
    expect(r.step).toBe('confirm');
    expect(r.say).toContain('CBI officer');
    expect(r.say).toContain('₹50,000');
    expect(r.say).toMatch(/Sahi hai\?$/);
  });

  it('P8: correctionsAsked=2 and LLM says confirm → forced verdict', () => {
    const out: LLMOutput = { step: 'confirm', say: 'Sahi hai?', verdict: null };
    const t = 'bank wale ne OTP maanga';
    const r = applyPolicy(out, evaluateRules(t), ctx({ correctionsAsked: 2, readbackConfirmed: false }, t));
    expect(r.step).toBe('verdict');
    expect(r.step === 'verdict' && r.verdict.risk).toBe('high');
    expect(r.source).toBe('rules');
  });

  it('P9: a question asking for the OTP is replaced with a safe template', () => {
    const out: LLMOutput = { step: 'follow_up', say: 'Kripya apna OTP batayein.', verdict: null };
    const r = applyPolicy(out, evaluateRules('x'), ctx({ readbackConfirmed: false }));
    expect(r.step).toBe('follow_up');
    expect(r.say).not.toMatch(/otp/i);
  });

  it('keeps safe advice that mentions OTP', () => {
    const out = verdictOut('high', 0.9, { verdictText: 'OTP kisi ko mat batayiye. Phone kaat dijiye.' });
    const r = applyPolicy(out, evaluateRules('x'), ctx());
    expect(r.step === 'verdict' && r.verdict.verdictText).toContain('OTP kisi ko mat');
  });

  it('follow_up increments the counter', () => {
    const out: LLMOutput = { step: 'follow_up', say: 'Kya unhone paise maange?', verdict: null };
    const r = applyPolicy(out, evaluateRules('x'), ctx({ followUpsAsked: 1, readbackConfirmed: false }));
    expect(r.step === 'follow_up' && r.followUpsAsked).toBe(2);
  });

  it('alreadyPaid attaches a complaint and masks numbers in the summary', () => {
    const out = verdictOut('high', 0.9, {
      alreadyPaid: true,
      amount: 20000,
      summary: 'Sent money to 9812345678.',
    });
    const r = applyPolicy(out, evaluateRules('x'), ctx());
    expect(r.step === 'verdict' && r.complaint?.text).toContain('₹20,000');
    expect(r.step === 'verdict' && r.verdict.summary).not.toContain('9812345678');
  });

  it('never returns low when rules say medium', () => {
    const t = 'ek parcel aaya hai';
    const r = applyPolicy(verdictOut('low', 0.99), evaluateRules(t), ctx({}, t));
    expect(r.step === 'verdict' && r.verdict.risk).toBe('medium');
  });
});
