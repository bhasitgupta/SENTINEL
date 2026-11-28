import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as transcribe } from '@/app/api/transcribe/route';
import { POST as speak } from '@/app/api/speak/route';
import { GET as health } from '@/app/api/health/route';
import { setRepoForTests } from '@/lib/db/repo';
import { audioReq, ctx, getReq, jsonReq, setupEnv, stubFetch, wav } from './helpers';

beforeEach(() => {
  setupEnv();
});

describe('POST /api/transcribe', () => {
  it('A1: valid 5 s WAV → transcript', async () => {
    const { calls } = stubFetch({
      'speech-to-text': () =>
        Response.json({ request_id: 'r', transcript: 'CBI wale ne video call kiya', language_code: 'hi-IN' }),
    });
    const res = await transcribe(await audioReq(wav(5)), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toBeTruthy();
    const body = await res.json();
    expect(body).toEqual({
      transcript: 'CBI wale ne video call kiya',
      detectedLanguage: 'hi-IN',
      spokenLanguage: 'hinglish',
      unclear: false,
      durationMs: 5000,
    });
    expect(calls['speech-to-text']).toBe(1);
  });

  it('A2: 0.5 s WAV → 400 AUDIO_TOO_SHORT, Sarvam not called', async () => {
    const { calls } = stubFetch({ 'speech-to-text': () => Response.json({ transcript: 'x' }) });
    const res = await transcribe(await audioReq(wav(0.5)), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('AUDIO_TOO_SHORT');
    expect(calls['speech-to-text']).toBeUndefined();
  });

  it('A3: 35 s WAV → 400 AUDIO_TOO_LONG', async () => {
    stubFetch({});
    const res = await transcribe(await audioReq(wav(35)), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('AUDIO_TOO_LONG');
  });

  it('A3b: upload over 2 MB → AUDIO_TOO_LARGE before parsing', async () => {
    stubFetch({});
    const res = await transcribe(await audioReq(wav(70)), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('AUDIO_TOO_LARGE');
  });

  it('A4: Sarvam 500 twice → 502 STT_FAILED retryable, called 2×', async () => {
    const { calls } = stubFetch({ 'speech-to-text': () => new Response('boom', { status: 500 }) });
    const res = await transcribe(await audioReq(wav(3)), ctx);
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error).toMatchObject({ code: 'STT_FAILED', retryable: true });
    expect(calls['speech-to-text']).toBe(2);
  });

  it('A4b: Groq-only config → Whisper auto-detects language with a Hinglish prompt, no Sarvam call', async () => {
    const { resetEnvCache } = await import('@/lib/env');
    vi.stubEnv('SARVAM_API_KEY', '');
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_1234567890');
    resetEnvCache();
    let sent: FormData | null = null;
    const { calls } = stubFetch({
      'audio/transcriptions': ({ body }) => {
        sent = body as FormData;
        return Response.json({ text: 'CBI wale ne video call kiya', language: 'hindi' });
      },
    });
    const res = await transcribe(await audioReq(wav(3)), ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.transcript).toBe('CBI wale ne video call kiya');
    expect(body.spokenLanguage).toBe('hinglish');
    expect(calls['audio/transcriptions']).toBe(1);
    const form = sent as FormData | null;
    expect(form?.get('model')).toBe('whisper-large-v3');
    expect(form?.get('language')).toBeNull();
    expect(form?.get('response_format')).toBe('verbose_json');
    expect(String(form?.get('prompt'))).toMatch(/OTP/);
  });

  it('A4e: English spoken with the app in Hinglish → spokenLanguage en', async () => {
    const { resetEnvCache } = await import('@/lib/env');
    vi.stubEnv('SARVAM_API_KEY', '');
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_1234567890');
    resetEnvCache();
    stubFetch({
      'audio/transcriptions': () =>
        Response.json({ text: 'A man from my bank asked for the OTP on my phone.', language: 'english' }),
    });
    const body = await (await transcribe(await audioReq(wav(3)), ctx)).json();
    expect(body.spokenLanguage).toBe('en');
  });

  it('A4f: Urdu-script result → retried once with Hindi forced', async () => {
    const { resetEnvCache } = await import('@/lib/env');
    vi.stubEnv('SARVAM_API_KEY', '');
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_1234567890');
    resetEnvCache();
    const forced: Array<string | null> = [];
    const { calls } = stubFetch({
      'audio/transcriptions': ({ body }) => {
        const lang = (body as FormData).get('language');
        forced.push(typeof lang === 'string' ? lang : null);
        return lang
          ? Response.json({ text: 'बैंक वाले ने ओटीपी मांगा', language: 'hindi' })
          : Response.json({ text: 'بینک والے نے او ٹی پی مانگا', language: 'urdu' });
      },
    });
    const body = await (await transcribe(await audioReq(wav(3)), ctx)).json();
    expect(calls['audio/transcriptions']).toBe(2);
    expect(forced).toEqual([null, 'hi']);
    expect(body.transcript).toBe('बैंक वाले ने ओटीपी मांगा');
    expect(body.spokenLanguage).toBe('hi');
  });

  it('A4g: Whisper silence hallucination → unclear', async () => {
    const { resetEnvCache } = await import('@/lib/env');
    vi.stubEnv('SARVAM_API_KEY', '');
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_1234567890');
    resetEnvCache();
    stubFetch({
      'audio/transcriptions': () => Response.json({ text: 'Thank you for watching!', language: 'english' }),
    });
    const body = await (await transcribe(await audioReq(wav(3)), ctx)).json();
    expect(body.unclear).toBe(true);
    expect(body.spokenLanguage).toBeNull();
  });

  it('A4c: Sarvam fails → falls back to Groq', async () => {
    const { resetEnvCache } = await import('@/lib/env');
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_1234567890');
    resetEnvCache();
    const { calls } = stubFetch({
      'speech-to-text': () => new Response('boom', { status: 500 }),
      'audio/transcriptions': () => Response.json({ text: 'Bank wale ne OTP maanga' }),
    });
    const res = await transcribe(await audioReq(wav(3)), ctx);
    expect(res.status).toBe(200);
    expect((await res.json()).transcript).toBe('Bank wale ne OTP maanga');
    expect(calls['speech-to-text']).toBe(2);
    expect(calls['audio/transcriptions']).toBe(1);
  });

  it('A4d: no voice keys → 502 STT_FAILED not retryable', async () => {
    const { resetEnvCache } = await import('@/lib/env');
    vi.stubEnv('SARVAM_API_KEY', '');
    resetEnvCache();
    stubFetch({});
    const res = await transcribe(await audioReq(wav(3)), ctx);
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatchObject({ code: 'STT_FAILED', retryable: false });
  });

  it('A5: missing x-device-id → 400 DEVICE_ID_REQUIRED', async () => {
    const res = await transcribe(await audioReq(wav(3), { device: null }), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('DEVICE_ID_REQUIRED');
  });

  it('rejects non-WAV uploads and wrong content type', async () => {
    stubFetch({});
    const res = await transcribe(
      await audioReq(new TextEncoder().encode('not audio at all, definitely not a wav file............')),
      ctx,
    );
    expect(res.status).toBe(400);
    const res2 = await transcribe(jsonReq('/api/transcribe', { audio: 'x' }), ctx);
    expect(res2.status).toBe(415);
  });

  it('blocks cross-site browser requests', async () => {
    const req = await audioReq(wav(3));
    const headers = new Headers(req.headers);
    headers.set('origin', 'https://evil.example');
    headers.set('host', 'localhost');
    const res = await transcribe(new Request(req, { headers }), ctx);
    expect(res.status).toBe(403);
  });
});

describe('POST /api/speak', () => {
  it('A13: Sarvam 200 → audio; identical second call is cached', async () => {
    const { calls } = stubFetch({
      'text-to-speech': () => Response.json({ request_id: 'r', audios: ['UklGRgAAAABXQVZF'] }),
    });
    const r1 = await speak(jsonReq('/api/speak', { text: 'Namaste', language: 'hinglish' }), ctx);
    expect(r1.status).toBe(200);
    expect(await r1.json()).toEqual({
      audioBase64: 'UklGRgAAAABXQVZF',
      mimeType: 'audio/wav',
      cached: false,
    });
    const r2 = await speak(jsonReq('/api/speak', { text: 'Namaste', language: 'hinglish' }), ctx);
    expect((await r2.json()).cached).toBe(true);
    expect(calls['text-to-speech']).toBe(1);
  });

  it('sends Sarvam the speakable text and the documented fields', async () => {
    let sent: unknown;
    stubFetch({
      'text-to-speech': ({ body }) => {
        sent = body;
        return Response.json({ audios: ['UklGRg=='] });
      },
    });
    await speak(
      jsonReq('/api/speak', { text: 'Shak ho toh 1930 par call karein.', language: 'hinglish' }),
      ctx,
    );
    expect(sent).toMatchObject({
      language_code: 'hi-IN',
      model: 'bulbul:v3',
      pace: 0.9,
      speech_sample_rate: 22050,
    });
    expect((sent as { text: string }).text).toContain('ek nau teen shunya');
  });

  it('A14: 700 chars → 400', async () => {
    const res = await speak(jsonReq('/api/speak', { text: 'a'.repeat(700), language: 'en' }), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('missing provider config → 502 TTS_FAILED (never a 500)', async () => {
    const { resetEnvCache } = await import('@/lib/env');
    vi.stubEnv('SARVAM_API_KEY', '');
    resetEnvCache();
    const res = await speak(jsonReq('/api/speak', { text: 'Namaste ji', language: 'hi' }), ctx);
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatchObject({ code: 'TTS_FAILED', retryable: false });
  });

  it('TTS failure → 502 TTS_FAILED', async () => {
    stubFetch({ 'text-to-speech': () => new Response('x', { status: 503 }) });
    const res = await speak(jsonReq('/api/speak', { text: 'Namaste ji', language: 'hi' }), ctx);
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe('TTS_FAILED');
  });
});

describe('GET /api/health', () => {
  it('A20: no DB env → 200, db "unconfigured", no secrets', async () => {
    setRepoForTests(null);
    const res = await health(getReq('/api/health', null), ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      status: 'ok',
      checks: { sarvamKey: true, llmKey: true, db: 'unconfigured' },
    });
    expect(JSON.stringify(body)).not.toContain('sk_test');
  });
});
