import { afterEach, describe, expect, it, vi } from 'vitest';
import { getEnv, resetEnvCache } from '@/lib/env';
import { ApiError } from '@/lib/http/errors';
import { createRateLimiter } from '@/lib/http/rateLimit';
import { buildFamilyAlertUrl } from '@/lib/client/whatsapp';
import { normalizeIndianPhone, FamilyInput } from '@/lib/schemas/family';
import { reducer, initialState, trimTurns, buildAnalyzeRequest } from '@/lib/client/conversation';
import { PATTERNS } from '@/lib/scam/patterns';
import type { Turn } from '@/lib/schemas/common';

const GOOD_ENV = {
  SARVAM_API_KEY: 'sk_test_1234567890',
  LLM_BASE_URL: 'https://llm.example.com/v1',
  LLM_API_KEY: 'llm_test_1234567890',
  LLM_MODEL: 'test-model',
};

describe('env', () => {
  afterEach(() => resetEnvCache());

  it('missing LLM_API_KEY throws, listing names only (never values)', () => {
    vi.stubEnv('SARVAM_API_KEY', GOOD_ENV.SARVAM_API_KEY);
    vi.stubEnv('LLM_BASE_URL', GOOD_ENV.LLM_BASE_URL);
    vi.stubEnv('LLM_API_KEY', '');
    vi.stubEnv('LLM_MODEL', GOOD_ENV.LLM_MODEL);
    expect(() => getEnv()).toThrowError(/LLM_API_KEY/);
    expect(() => getEnv()).not.toThrowError(/sk_test/);
  });

  it('voice keys are optional; Groq STT model defaults', () => {
    for (const [k, v] of Object.entries(GOOD_ENV)) vi.stubEnv(k, v);
    vi.stubEnv('SARVAM_API_KEY', '');
    vi.stubEnv('GROQ_API_KEY', '');
    vi.stubEnv('GROQ_STT_MODEL', '');
    const env = getEnv();
    expect(env.SARVAM_API_KEY).toBeUndefined();
    expect(env.GROQ_STT_MODEL).toBe('whisper-large-v3');
  });

  it('Supabase is optional and defaults apply', () => {
    for (const [k, v] of Object.entries(GOOD_ENV)) vi.stubEnv(k, v);
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SARVAM_TTS_SPEAKER', '');
    const env = getEnv();
    expect(env.SUPABASE_URL).toBeUndefined();
    expect(env.SARVAM_TTS_SPEAKER).toBeUndefined();
    expect(env.SARVAM_STT_MODEL).toBe('saaras:v3');
    expect(env.RATE_LIMIT_PER_MIN).toBe(30);
  });
});

describe('errors', () => {
  it('maps codes to status and retryable', () => {
    expect(new ApiError('RATE_LIMITED').status).toBe(429);
    expect(new ApiError('RATE_LIMITED').retryable).toBe(true);
    expect(new ApiError('VALIDATION_ERROR').retryable).toBe(false);
    expect(new ApiError('DB_UNAVAILABLE').toBody().error.code).toBe('DB_UNAVAILABLE');
  });
});

describe('rate limiter', () => {
  it('allows N per window, blocks N+1, recovers after the window', () => {
    const rl = createRateLimiter({ limit: 30 });
    for (let i = 0; i < 30; i++) expect(rl.hit('k', 1000)).toBe(true);
    expect(rl.hit('k', 1000)).toBe(false);
    expect(rl.hit('other', 1000)).toBe(true);
    expect(rl.hit('k', 62_000)).toBe(true);
  });
  it('caps the number of tracked keys', () => {
    const rl = createRateLimiter({ limit: 1, maxKeys: 3 });
    ['a', 'b', 'c', 'd'].forEach((k) => rl.hit(k, 0));
    expect(rl.hit('a', 0)).toBe(true); // evicted, so allowed again
  });
});

describe('phones and family input', () => {
  it.each([
    ['9812345678', '+919812345678'],
    ['98123 45678', '+919812345678'],
    ['+91 98123-45678', '+919812345678'],
    ['09812345678', '+919812345678'],
    ['5812345678', null],
    ['981234567', null],
  ])('%s → %s', (input, out) => {
    expect(normalizeIndianPhone(input)).toBe(out);
  });
  it('rejects markup in names and more than 3 contacts', () => {
    const c = { name: 'Rohit', relation: 'beta', phone: '9812345678' };
    expect(
      FamilyInput.safeParse({ profile: { name: '<b>x</b>', language: 'hi' }, contacts: [] }).success,
    ).toBe(false);
    expect(
      FamilyInput.safeParse({ profile: { name: 'Kamla', language: 'hi' }, contacts: [c, c, c, c] }).success,
    ).toBe(false);
  });
});

describe('whatsapp', () => {
  it('builds a wa.me URL without "+", encoded text and the risk word', () => {
    const url = buildFamilyAlertUrl(
      { phone: '+919812345678' },
      {
        risk: 'high',
        patternLabel: PATTERNS.digital_arrest.label,
        summary: 'CBI & video call',
        alreadyPaid: false,
      },
      'hinglish',
      'Kamla',
    );
    expect(url.startsWith('https://wa.me/919812345678?text=')).toBe(true);
    expect(url).not.toContain('+91');
    const text = decodeURIComponent(url.split('text=')[1] ?? '');
    expect(text).toContain('KHATRA');
    expect(text).toContain('Kamla ji');
    expect(url).not.toContain(' ');
  });
});

describe('conversation reducer', () => {
  const s0 = initialState('11111111-1111-4111-8111-111111111111', 'hinglish');

  it('user text → analyzing; follow_up → awaiting_answer', () => {
    let s = reducer(s0, { type: 'USER_TEXT', text: 'CBI ne call kiya' });
    expect(s.phase).toBe('analyzing');
    s = reducer(s, {
      type: 'ANALYZED',
      res: { step: 'follow_up', say: 'Paise maange?', ttsText: 'x', followUpsAsked: 1, source: 'llm' },
    });
    expect(s.phase).toBe('awaiting_answer');
    expect(s.followUpsAsked).toBe(1);
    expect(s.lastStep).toBe('follow_up');
  });

  it('correction increments the counter and resets confirmation', () => {
    const s = reducer(
      { ...s0, readbackConfirmed: true },
      { type: 'CORRECTION', text: 'nahi', prompt: { say: 'Kaunsi?', tts: 'x' } },
    );
    expect(s.correctionsAsked).toBe(1);
    expect(s.readbackConfirmed).toBe(false);
    expect(s.turns.at(-1)?.step).toBe('correction');
  });

  it('unclear returns to idle without turns', () => {
    expect(
      reducer({ ...s0, phase: 'transcribing' }, { type: 'UNCLEAR', prompt: { say: 'a', tts: 'b' } }).phase,
    ).toBe('idle');
  });

  it('trims to 12 turns keeping the first story', () => {
    const turns: Turn[] = Array.from({ length: 15 }, (_, i) => ({
      role: i % 2 ? 'assistant' : 'user',
      text: `t${i}`,
    }));
    const out = trimTurns(turns);
    expect(out).toHaveLength(12);
    expect(out[0]?.text).toBe('t0');
    expect(out.at(-1)?.text).toBe('t14');
    expect(buildAnalyzeRequest({ ...s0, turns }).turns).toHaveLength(12);
  });
});
