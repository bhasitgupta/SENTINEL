import { describe, expect, it } from 'vitest';
import { classifyYesNo } from '@/lib/scam/intent';
import { buildComplaint } from '@/lib/scam/complaint';
import { buildFallbackVerdict } from '@/lib/scam/fallback';
import { evaluateRules } from '@/lib/scam/rules';
import { PATTERNS } from '@/lib/scam/patterns';
import { isUnsafeAsk, templateVerdict } from '@/lib/scam/verdict';
import { FIXED_PROMPTS, LINE_1930 } from '@/lib/i18n/prompts';
import { getScenarioFallback, SCENARIOS } from '@/lib/demo/scenarios';
import { PATTERN_IDS, type AppLanguage } from '@/lib/schemas/common';
import type { Verdict } from '@/lib/schemas/analyze';

describe('classifyYesNo', () => {
  it.each([
    ['haan ji', 'yes'],
    ['Haan sahi hai', 'yes'],
    ['हाँ, सही है', 'yes'],
    ['yes correct', 'yes'],
    ['nahi galat', 'no'],
    ['ji nahi', 'no'],
    ['haan... nahi nahi galat', 'no'],
    ['नहीं', 'no'],
    ['uske baad usne paise maange', 'unknown'],
    ['', 'unknown'],
  ])('%s → %s', (text, expected) => {
    expect(classifyYesNo(text)).toBe(expected);
  });
});

const baseVerdict: Verdict = {
  pattern: 'digital_arrest',
  patternLabel: PATTERNS.digital_arrest.label,
  risk: 'high',
  verdictText: 'x',
  oneAction: 'y',
  alreadyPaid: true,
  amount: 50000,
  paymentMethod: 'UPI (PhonePe)',
  callerClaim: 'CBI officer',
  callerContact: null,
  summary: 'Caller posing as CBI asked for money on video call.',
  confidence: 0.9,
};

describe('buildComplaint', () => {
  it('formats the amount, omits null fields and stays ≤ 1200 chars', () => {
    const c = buildComplaint(baseVerdict, [], new Date('2026-11-27T10:45:00Z'));
    expect(c.text).toContain('₹50,000 via UPI (PhonePe)');
    expect(c.text).toContain('Shikayat ka saar / Complaint summary');
    expect(c.text).toContain('27 Nov 2026');
    expect(c.fields['Caller number / ID']).toBeUndefined();
    expect(c.text.length).toBeLessThanOrEqual(1200);
  });
  it('clips very long summaries', () => {
    const c = buildComplaint({ ...baseVerdict, summary: 'a '.repeat(2000) }, [], new Date());
    expect(c.text.length).toBeLessThanOrEqual(1200);
  });
});

describe('fallback verdicts', () => {
  const langs: AppLanguage[] = ['hi', 'hinglish', 'en'];
  it.each(langs)('every pattern templates a non-empty verdict in %s', (lang) => {
    for (const p of PATTERN_IDS) {
      const t = templateVerdict(p === 'likely_genuine' ? 'low' : 'high', p, lang);
      expect(t.say.length).toBeGreaterThan(10);
      expect(t.tts.length).toBeGreaterThan(10);
      expect(t.oneAction.length).toBeGreaterThan(2);
    }
  });

  it('no rule hits → medium with unsure_default text, never low', () => {
    const r = buildFallbackVerdict(evaluateRules('meri beti ne call kiya'), {
      language: 'hinglish',
      turns: [{ role: 'user', text: 'meri beti ne call kiya' }],
      now: new Date(),
    });
    expect(r.verdict.risk).toBe('medium');
    expect(r.verdict.verdictText).toBe(FIXED_PROMPTS.unsure_default.hinglish);
    expect(r.say.endsWith(LINE_1930.hinglish)).toBe(true);
    expect(r.source).toBe('rules');
  });

  it('rule hits drive pattern + complaint when already paid', () => {
    const text = 'Naye number se call aaya bete ka accident hua. Maine PhonePe se ₹20,000 bhej diye.';
    const r = buildFallbackVerdict(evaluateRules(text), {
      language: 'en',
      turns: [{ role: 'user', text }],
      now: new Date(),
    });
    expect(r.verdict.risk).toBe('high');
    expect(r.verdict.pattern).toBe('family_emergency');
    expect(r.verdict.alreadyPaid).toBe(true);
    expect(r.verdict.paymentMethod).toBe('UPI (PhonePe)');
    expect(r.complaint?.text).toContain('₹20,000');
  });
});

describe('demo scenarios', () => {
  it.each(SCENARIOS.map((s) => s.id))('%s fallback is complete in all languages', (id) => {
    for (const lang of ['hi', 'hinglish', 'en'] as const) {
      const r = getScenarioFallback(id, lang, [{ role: 'user', text: 'x' }], new Date());
      expect(r.source).toBe('demo_fallback');
      expect(r.say.endsWith(LINE_1930[lang])).toBe(true);
    }
  });
  it('genuine bank is green and the paid scenario has a complaint', () => {
    expect(getScenarioFallback('genuine_bank', 'en', [], new Date()).verdict.risk).toBe('low');
    expect(getScenarioFallback('already_paid', 'en', [], new Date()).complaint).not.toBeNull();
  });
  it('genuine bank transcript does not trip the rules', () => {
    for (const lang of ['hi', 'hinglish', 'en'] as const) {
      const s = SCENARIOS.find((x) => x.id === 'genuine_bank');
      expect(evaluateRules(s?.transcript[lang] ?? '').risk).toBeNull();
    }
  });
  it('scam transcripts are high by rules alone', () => {
    for (const id of ['digital_arrest', 'kyc_block', 'already_paid'] as const) {
      const s = SCENARIOS.find((x) => x.id === id);
      for (const lang of ['hi', 'hinglish', 'en'] as const) {
        expect(evaluateRules(s?.transcript[lang] ?? '').risk, `${id}/${lang}`).toBe('high');
      }
    }
  });
});

describe('isUnsafeAsk', () => {
  it.each([
    ['Apna OTP batayein.', true],
    ['Aapka account number kya hai?', true],
    ['Please tell me your PIN.', true],
    ['अपना ओटीपी बताइए।', true],
    ['OTP kisi ko mat batayiye.', false],
    ['Never share your PIN.', false],
    ['Kya unhone OTP maanga?', false],
  ])('%s → %s', (text, unsafe) => {
    expect(isUnsafeAsk(text)).toBe(unsafe);
  });
});
