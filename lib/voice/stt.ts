import 'server-only';
import { z } from 'zod';

import { ApiError } from '@/lib/http/errors';
import type { AppLanguage } from '@/lib/schemas/common';
import { log } from '@/lib/log';
import { groqTranscribe } from './groqStt';
import { spokenLanguage } from './spokenLanguage';
import { sarvamFetch, voiceEnv } from './sarvamClient';

const SttResponse = z.object({
  transcript: z.string(),
  language_code: z.string().nullable().optional(),
});

/**
 * App language → Sarvam mode + language_code (VOICE_PIPELINE §2). The language is always
 * auto-detected ("unknown"): people often answer in English with the app in Hindi, and vice versa.
 */
export function sttParams(lang: AppLanguage): { mode: string; languageCode: string } {
  if (lang === 'hinglish') return { mode: 'codemix', languageCode: 'unknown' };
  return { mode: 'transcribe', languageCode: 'unknown' };
}

export function cleanTranscript(text: string): { transcript: string; unclear: boolean } {
  const transcript = text.replace(/\s+/g, ' ').trim().slice(0, 1000);
  const words = transcript.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w));
  return { transcript, unclear: words.length < 3 };
}

export type SttProvider = 'sarvam' | 'groq';

/** Providers to try, in order: STT_PROVIDER first (else Sarvam), then the other one as fallback. */
export function sttOrder(env: {
  SARVAM_API_KEY?: string;
  GROQ_API_KEY?: string;
  STT_PROVIDER?: SttProvider;
}): SttProvider[] {
  const has: Record<SttProvider, boolean> = {
    sarvam: Boolean(env.SARVAM_API_KEY),
    groq: Boolean(env.GROQ_API_KEY),
  };
  const first: SttProvider = env.STT_PROVIDER ?? 'sarvam';
  const order: SttProvider[] = [first, first === 'sarvam' ? 'groq' : 'sarvam'];
  return order.filter((p) => has[p]);
}

async function sarvamTranscribe(
  wav: Uint8Array,
  lang: AppLanguage,
  model: string,
): Promise<{ text: string; language: string | null }> {
  const { mode, languageCode } = sttParams(lang);
  const raw = await sarvamFetch('/speech-to-text', {
    timeoutMs: 15_000,
    errorCode: 'STT_FAILED',
    body: () => {
      const form = new FormData();
      form.set('file', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'audio.wav');
      form.set('model', model);
      form.set('mode', mode);
      form.set('language_code', languageCode);
      return form;
    },
  });
  const parsed = SttResponse.safeParse(raw);
  if (!parsed.success) throw new ApiError('STT_FAILED');
  return { text: parsed.data.transcript, language: parsed.data.language_code ?? null };
}

export async function transcribe(
  wav: Uint8Array,
  lang: AppLanguage,
): Promise<{
  transcript: string;
  detectedLanguage: string | null;
  spokenLanguage: AppLanguage | null;
  unclear: boolean;
}> {
  const env = voiceEnv('STT_FAILED');
  const order = sttOrder(env);
  if (order.length === 0) {
    log.error('stt_not_configured');
    throw new ApiError('STT_FAILED', { retryable: false });
  }
  let lastError: unknown;
  for (const provider of order) {
    try {
      const out =
        provider === 'groq' && env.GROQ_API_KEY
          ? await groqTranscribe(wav, lang, { apiKey: env.GROQ_API_KEY, model: env.GROQ_STT_MODEL })
          : await sarvamTranscribe(wav, lang, env.SARVAM_STT_MODEL);
      const { transcript, unclear } = cleanTranscript(out.text);
      return {
        transcript,
        detectedLanguage: out.language,
        spokenLanguage: unclear ? null : spokenLanguage(transcript, out.language),
        unclear,
      };
    } catch (e) {
      lastError = e;
      log.warn('stt_provider_failed', { provider });
    }
  }
  throw lastError instanceof ApiError ? lastError : new ApiError('STT_FAILED');
}
