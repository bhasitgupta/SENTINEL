import 'server-only';
import { z } from 'zod';

import { ApiError } from '@/lib/http/errors';
import type { AppLanguage } from '@/lib/schemas/common';
import { sarvamFetch, voiceEnv } from './sarvamClient';

const SttResponse = z.object({
  transcript: z.string(),
  language_code: z.string().nullable().optional(),
});

/** App language → Sarvam mode + language_code (VOICE_PIPELINE §2). */
export function sttParams(lang: AppLanguage): { mode: string; languageCode: string } {
  if (lang === 'hinglish') return { mode: 'codemix', languageCode: 'unknown' };
  if (lang === 'hi') return { mode: 'transcribe', languageCode: 'hi-IN' };
  return { mode: 'transcribe', languageCode: 'en-IN' };
}

export function cleanTranscript(text: string): { transcript: string; unclear: boolean } {
  const transcript = text.replace(/\s+/g, ' ').trim().slice(0, 1000);
  const words = transcript.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w));
  return { transcript, unclear: words.length < 3 };
}

export async function transcribe(
  wav: Uint8Array,
  lang: AppLanguage,
): Promise<{ transcript: string; detectedLanguage: string | null; unclear: boolean }> {
  const env = voiceEnv('STT_FAILED');
  const { mode, languageCode } = sttParams(lang);
  const raw = await sarvamFetch('/speech-to-text', {
    timeoutMs: 15_000,
    errorCode: 'STT_FAILED',
    body: () => {
      const form = new FormData();
      form.set('file', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'audio.wav');
      form.set('model', env.SARVAM_STT_MODEL);
      form.set('mode', mode);
      form.set('language_code', languageCode);
      return form;
    },
  });
  const parsed = SttResponse.safeParse(raw);
  if (!parsed.success) throw new ApiError('STT_FAILED');
  const { transcript, unclear } = cleanTranscript(parsed.data.transcript);
  return { transcript, detectedLanguage: parsed.data.language_code ?? null, unclear };
}
