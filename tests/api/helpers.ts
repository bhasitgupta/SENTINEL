import { vi } from 'vitest';
import { encodeWavBytes } from '@/lib/client/wav';
import { resetEnvCache } from '@/lib/env';
import { resetRateLimits } from '@/lib/http/handler';
import { resetTtsCache } from '@/lib/voice/tts';
import { resetLlmClientState } from '@/lib/llm/client';
import { setRepoForTests } from '@/lib/db/repo';
import { InMemoryRepo } from '@/lib/db/memoryRepo';

export const DEVICE = '00000000-0000-4000-8000-000000000001';
export const OTHER_DEVICE = '00000000-0000-4000-8000-000000000002';
export const CHECK_ID = '00000000-0000-4000-8000-0000000000aa';

export function setupEnv(): InMemoryRepo {
  vi.stubEnv('SARVAM_API_KEY', 'sk_test_1234567890');
  vi.stubEnv('LLM_BASE_URL', 'https://llm.example.com/v1');
  vi.stubEnv('LLM_API_KEY', 'llm_test_1234567890');
  vi.stubEnv('LLM_MODEL', 'test-model');
  vi.stubEnv('GROQ_API_KEY', '');
  vi.stubEnv('STT_PROVIDER', '');
  vi.stubEnv('LLM_REASONING_EFFORT', '');
  vi.stubEnv('RATE_LIMIT_PER_MIN', '30');
  vi.stubEnv('LOG_LEVEL', 'error');
  resetEnvCache();
  resetRateLimits();
  resetTtsCache();
  resetLlmClientState();
  const repo = new InMemoryRepo();
  setRepoForTests(repo);
  return repo;
}

export function wav(seconds: number): Uint8Array {
  return encodeWavBytes(new Float32Array(Math.round(16000 * seconds)).map((_, i) => Math.sin(i / 10) * 0.3));
}

export function jsonReq(
  url: string,
  body: unknown,
  opts: { method?: string; device?: string | null; ip?: string } = {},
): Request {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-forwarded-for': opts.ip ?? '10.0.0.1',
  };
  if (opts.device !== null) headers['x-device-id'] = opts.device ?? DEVICE;
  return new Request(`http://localhost${url}`, {
    method: opts.method ?? 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

export function getReq(url: string, device: string | null = DEVICE): Request {
  const headers: Record<string, string> = { 'x-forwarded-for': '10.0.0.1' };
  if (device) headers['x-device-id'] = device;
  return new Request(`http://localhost${url}`, { headers });
}

/** Multipart request with a fully serialised body and a content-length, like a real upload. */
export async function audioReq(
  bytes: Uint8Array,
  opts: { device?: string | null; language?: string } = {},
): Promise<Request> {
  const form = new FormData();
  form.set('audio', new Blob([bytes as BlobPart], { type: 'audio/wav' }), 'a.wav');
  form.set('language', opts.language ?? 'hinglish');
  const encoded = new Response(form);
  const body = new Uint8Array(await encoded.arrayBuffer());
  const headers: Record<string, string> = {
    'x-forwarded-for': '10.0.0.1',
    'content-type': encoded.headers.get('content-type') ?? '',
    'content-length': String(body.byteLength),
  };
  if (opts.device !== null) headers['x-device-id'] = opts.device ?? DEVICE;
  return new Request('http://localhost/api/transcribe', { method: 'POST', headers, body });
}

export const ctx = { params: Promise.resolve({}) } as { params: Promise<Record<string, never>> };

/** Fetch stub that routes by URL. Each handler returns a Response (or throws to simulate network errors). */
export function stubFetch(
  routes: Record<string, (req: { url: string; body: unknown }) => Response | Promise<Response>>,
): {
  calls: Record<string, number>;
} {
  const calls: Record<string, number> = {};
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const key = Object.keys(routes).find((k) => url.includes(k));
      if (!key) throw new Error(`unexpected fetch ${url}`);
      calls[key] = (calls[key] ?? 0) + 1;
      const handler = routes[key];
      if (!handler) throw new Error('no handler');
      let body: unknown = init?.body;
      if (typeof body === 'string') {
        try {
          body = JSON.parse(body);
        } catch {
          /* keep raw */
        }
      }
      return handler({ url, body });
    }),
  );
  return { calls };
}

export function llmReply(obj: unknown): Response {
  return Response.json({
    choices: [{ message: { content: typeof obj === 'string' ? obj : JSON.stringify(obj) } }],
  });
}
