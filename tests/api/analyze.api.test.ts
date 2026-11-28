import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as analyzeRoute } from '@/app/api/analyze/route';
import { analyze } from '@/lib/scam/analyzer';
import { LINE_1930 } from '@/lib/i18n/prompts';
import { CHECK_ID, ctx, jsonReq, llmReply, setupEnv, stubFetch } from './helpers';

beforeEach(() => {
  setupEnv();
});

const base = {
  checkId: CHECK_ID,
  language: 'hinglish',
  followUpsAsked: 0,
  correctionsAsked: 0,
  readbackConfirmed: false,
};

const verdictJson = (risk: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({
  step: 'verdict',
  say: 'Yeh dhokha hai. Paise mat bhejiye.',
  ttsText: 'यह धोखा है। पैसे मत भेजिए।',
  verdict: {
    pattern: 'digital_arrest',
    risk,
    verdictText: 'Yeh dhokha hai. Paise mat bhejiye.',
    oneAction: 'Phone kaat dijiye',
    alreadyPaid: false,
    amount: null,
    paymentMethod: null,
    callerClaim: 'CBI officer',
    callerContact: null,
    summary: 'Caller posing as CBI.',
    confidence: 0.9,
    ...over,
  },
});

async function post(body: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await analyzeRoute(jsonReq('/api/analyze', body), ctx);
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

describe('POST /api/analyze', () => {
  it('A6: LLM follow_up → follow_up with followUpsAsked +1', async () => {
    stubFetch({
      'chat/completions': () =>
        llmReply({
          step: 'follow_up',
          say: 'Kya unhone paise maange?',
          ttsText: 'क्या उन्होंने पैसे मांगे?',
          verdict: null,
        }),
    });
    const { status, json } = await post({
      ...base,
      turns: [{ role: 'user', text: 'CBI wale ka call aaya' }],
    });
    expect(status).toBe(200);
    expect(json).toMatchObject({ step: 'follow_up', followUpsAsked: 1, source: 'llm' });
  });

  it('A7: invalid JSON then valid → 200, LLM called 2×', async () => {
    let n = 0;
    const { calls } = stubFetch({
      'chat/completions': () =>
        ++n === 1
          ? llmReply('Sure! here you go: not json')
          : llmReply({ step: 'confirm', say: 'Aapne bataya ki CBI ne call kiya. Sahi hai?', verdict: null }),
    });
    const { status, json } = await post({
      ...base,
      turns: [{ role: 'user', text: 'CBI wale ka call aaya' }],
    });
    expect(status).toBe(200);
    expect(json.step).toBe('confirm');
    expect(calls['chat/completions']).toBe(2);
  });

  it('A8: LLM times out → verdict from rules', async () => {
    const res = await analyze(
      {
        ...base,
        language: 'hinglish',
        turns: [{ role: 'user', text: 'bank wale ne OTP maanga' }],
        readbackConfirmed: true,
        demoScenarioId: null,
      },
      {
        llm: () => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 20)),
        llmBudgetMs: 10,
      },
    );
    expect(res.step).toBe('verdict');
    expect(res.source).toBe('rules');
    expect(res.step === 'verdict' && res.verdict.risk).toBe('high');
  });

  it('A9: LLM says low but transcript has OTP → high', async () => {
    stubFetch({
      'chat/completions': () => llmReply(verdictJson('low', { pattern: 'likely_genuine', confidence: 0.95 })),
    });
    const { json } = await post({
      ...base,
      readbackConfirmed: true,
      turns: [{ role: 'user', text: 'bank wale ne OTP maanga' }],
    });
    expect(json.step).toBe('verdict');
    expect((json.verdict as { risk: string }).risk).toBe('high');
    expect(String(json.say).endsWith(LINE_1930.hinglish)).toBe(true);
  });

  it('A10: alreadyPaid → complaint present', async () => {
    stubFetch({
      'chat/completions': () => llmReply(verdictJson('high', { alreadyPaid: true, amount: 50000 })),
    });
    const { json } = await post({
      ...base,
      readbackConfirmed: true,
      turns: [{ role: 'user', text: 'maine 50000 bhej diye CBI ko' }],
    });
    expect((json.complaint as { text: string }).text).toContain('₹50,000');
  });

  it('A11: demoScenarioId + LLM down → demo_fallback', async () => {
    stubFetch({ 'chat/completions': () => new Response('down', { status: 503 }) });
    const { json } = await post({
      ...base,
      demoScenarioId: 'digital_arrest',
      turns: [{ role: 'user', text: 'CBI video call' }],
    });
    expect(json.source).toBe('demo_fallback');
    expect((json.verdict as { risk: string }).risk).toBe('high');
  });

  it('A12: 13 turns → 400 VALIDATION_ERROR', async () => {
    const turns = Array.from({ length: 13 }, (_, i) => ({
      role: i % 2 ? 'assistant' : 'user',
      text: `t${i}`,
    }));
    const { status, json } = await post({ ...base, turns });
    expect(status).toBe(400);
    expect((json.error as { code: string }).code).toBe('VALIDATION_ERROR');
  });

  it('rejects a last turn from the assistant and oversized text', async () => {
    expect((await post({ ...base, turns: [{ role: 'assistant', text: 'hi' }] })).status).toBe(400);
    expect((await post({ ...base, turns: [{ role: 'user', text: 'a'.repeat(1001) }] })).status).toBe(400);
  });

  it('readback confirmed but LLM keeps confirming → asks again, then rules verdict', async () => {
    const { calls } = stubFetch({
      'chat/completions': () => llmReply({ step: 'confirm', say: 'Sahi hai?', verdict: null }),
    });
    const { json } = await post({
      ...base,
      readbackConfirmed: true,
      turns: [{ role: 'user', text: 'AnyDesk install karne ko bola' }],
    });
    expect(json.step).toBe('verdict');
    expect(json.source).toBe('rules');
    expect(calls['chat/completions']).toBe(2);
  });

  it('downgrades response_format once when the provider rejects it', async () => {
    let n = 0;
    stubFetch({
      'chat/completions': ({ body }) => {
        n += 1;
        if ((body as { response_format?: unknown }).response_format) {
          return new Response('{"error":"response_format not supported"}', { status: 400 });
        }
        return llmReply({ step: 'follow_up', say: 'Kisne call kiya?', verdict: null });
      },
    });
    const { json } = await post({ ...base, turns: [{ role: 'user', text: 'ek call aaya' }] });
    expect(json.step).toBe('follow_up');
    expect(n).toBe(2);
  });

  it('A19: 31 requests in a minute → 31st is 429', async () => {
    stubFetch({
      'chat/completions': () => llmReply({ step: 'follow_up', say: 'Kisne call kiya?', verdict: null }),
    });
    const body = { ...base, turns: [{ role: 'user', text: 'ek call aaya' }] };
    for (let i = 0; i < 30; i++) expect((await post(body)).status).toBe(200);
    const last = await analyzeRoute(jsonReq('/api/analyze', body), ctx);
    expect(last.status).toBe(429);
    expect(last.headers.get('retry-after')).toBe('60');
  });

  it('never logs transcripts at info level', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.stubEnv('LOG_LEVEL', 'info');
    stubFetch({ 'chat/completions': () => llmReply(verdictJson('high')) });
    await post({
      ...base,
      readbackConfirmed: true,
      turns: [{ role: 'user', text: 'SECRET-TRANSCRIPT-9876543210' }],
    });
    const logged = spy.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toContain('analyze_result');
    expect(logged).not.toContain('SECRET-TRANSCRIPT');
  });

  it('rejects non-JSON content types and bodies over 32 KB', async () => {
    const r1 = await analyzeRoute(
      new Request('http://localhost/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'x-device-id': '00000000-0000-4000-8000-000000000001' },
        body: '{}',
      }),
      ctx,
    );
    expect(r1.status).toBe(415);
    const r2 = await analyzeRoute(jsonReq('/api/analyze', { pad: 'x'.repeat(40_000) }), ctx);
    expect(r2.status).toBe(413);
  });
});
