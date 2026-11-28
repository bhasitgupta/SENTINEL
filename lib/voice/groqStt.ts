import 'server-only';
import { z } from 'zod';

import { ApiError } from '@/lib/http/errors';
import { log } from '@/lib/log';
import type { AppLanguage } from '@/lib/schemas/common';

const URL_TRANSCRIBE = 'https://api.groq.com/openai/v1/audio/transcriptions';

const GroqResponse = z.object({ text: z.string() });

/**
 * Whisper language + style prompt per app language. Hinglish has no Whisper code, so we pin Hindi
 * acoustics and bias the spelling toward Roman script with a short Hinglish prompt.
 */
export function groqSttParams(lang: AppLanguage): { language: string; prompt?: string } {
  if (lang === 'en') return { language: 'en' };
  if (lang === 'hi') return { language: 'hi' };
  return {
    language: 'hi',
    prompt: 'Haan, unhone call kiya aur paise maange. OTP nahi bataya. Bank, KYC, UPI, police.',
  };
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Groq Whisper speech-to-text. One retry on network/5xx/429; 401/403 logged as config errors. */
export async function groqTranscribe(
  wav: Uint8Array,
  lang: AppLanguage,
  cfg: { apiKey: string; model: string },
): Promise<string> {
  const { language, prompt } = groqSttParams(lang);
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    try {
      const form = new FormData();
      form.set('file', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'audio.wav');
      form.set('model', cfg.model);
      form.set('temperature', '0');
      form.set('response_format', 'json');
      form.set('language', language);
      if (prompt) form.set('prompt', prompt);

      const res = await fetch(URL_TRANSCRIBE, {
        method: 'POST',
        headers: { authorization: `Bearer ${cfg.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(15_000),
        redirect: 'error',
        cache: 'no-store',
      });
      log.info('groq_stt_call', { status: res.status, ms: Date.now() - started, attempt });
      if (res.status === 401 || res.status === 403) {
        log.error('groq_auth_error', { status: res.status });
        throw new ApiError('STT_FAILED', { retryable: false });
      }
      if (!res.ok) {
        if ((res.status >= 500 || res.status === 429) && attempt < 1) {
          await sleep(300);
          continue;
        }
        throw new ApiError('STT_FAILED', { retryable: res.status >= 500 || res.status === 429 });
      }
      const parsed = GroqResponse.safeParse(await res.json());
      if (!parsed.success) throw new ApiError('STT_FAILED');
      return parsed.data.text;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (attempt < 1) {
        await sleep(300);
        continue;
      }
      throw new ApiError('STT_FAILED');
    }
  }
}
