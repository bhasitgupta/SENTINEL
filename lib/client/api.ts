import { z } from 'zod';
import type { AppLanguage } from '@/lib/schemas/common';
import { ApiErrorBody } from '@/lib/schemas/common';
import { AnalyzeResponse, type AnalyzeRequestInput } from '@/lib/schemas/analyze';
import {
  ListChecksResponse,
  OkResponse,
  SaveCheckResponse,
  SpeakResponse,
  TranscribeResponse,
  type CheckPatch,
  type NewCheckInput,
} from '@/lib/schemas/io';
import { FamilyDto, type FamilyInputRaw } from '@/lib/schemas/family';
import { getDeviceId } from './device';

/**
 * Where the API lives. Empty on the website (same origin); the native app is a static bundle and
 * sets NEXT_PUBLIC_API_BASE to the live Sentinel URL at build time. Not a secret: it is a public URL.
 */
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

/** Client-side API error with the server's code (API_SPEC error envelope). */
export class ClientApiError extends Error {
  constructor(
    readonly code: string,
    readonly retryable: boolean,
    readonly status: number,
  ) {
    super(code);
    this.name = 'ClientApiError';
  }
}

async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  init: { method?: string; json?: unknown; form?: FormData; timeoutMs?: number } = {},
): Promise<T> {
  const headers: Record<string, string> = { 'x-device-id': getDeviceId() };
  let body: BodyInit | undefined;
  if (init.form) body = init.form;
  else if (init.json !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(init.json);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? (body ? 'POST' : 'GET'),
      headers,
      body,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
    });
  } catch (e) {
    const timeout = e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError');
    throw new ClientApiError(timeout ? 'TIMEOUT' : 'NETWORK', true, 0);
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = ApiErrorBody.safeParse(data);
    throw err.success
      ? new ClientApiError(err.data.error.code, err.data.error.retryable, res.status)
      : new ClientApiError('INTERNAL', res.status >= 500, res.status);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ClientApiError('BAD_RESPONSE', true, res.status);
  return parsed.data;
}

export const api = {
  transcribe(wav: Blob, language: AppLanguage): Promise<TranscribeResponse> {
    const form = new FormData();
    form.set('audio', wav, 'audio.wav');
    form.set('language', language);
    return request('/api/transcribe', TranscribeResponse, { form, timeoutMs: 25_000 });
  },
  analyze(req: AnalyzeRequestInput): Promise<AnalyzeResponse> {
    return request('/api/analyze', AnalyzeResponse, { json: req, timeoutMs: 28_000 });
  },
  speak(text: string, language: AppLanguage): Promise<SpeakResponse> {
    return request('/api/speak', SpeakResponse, {
      json: { text: text.slice(0, 600), language },
      timeoutMs: 15_000,
    });
  },
  saveCheck(body: NewCheckInput): Promise<{ id: string }> {
    return request('/api/checks', SaveCheckResponse, { json: body });
  },
  updateCheck(id: string, patch: CheckPatch): Promise<{ ok: true }> {
    return request(`/api/checks/${encodeURIComponent(id)}`, OkResponse, { method: 'PATCH', json: patch });
  },
  listChecks(): Promise<ListChecksResponse> {
    return request('/api/checks?limit=50', ListChecksResponse);
  },
  getFamily(): Promise<FamilyDto> {
    return request('/api/family', FamilyDto);
  },
  putFamily(body: FamilyInputRaw): Promise<FamilyDto> {
    return request('/api/family', FamilyDto, { method: 'PUT', json: body });
  },
  deleteFamily(): Promise<{ ok: true }> {
    return request('/api/family', OkResponse, { method: 'DELETE' });
  },
};
