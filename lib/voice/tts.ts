import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';

import { ApiError } from '@/lib/http/errors';
import { log } from '@/lib/log';
import type { AppLanguage } from '@/lib/schemas/common';
import { FIXED_PROMPTS, ttsForm } from '@/lib/i18n/prompts';
import { sarvamFetch, voiceEnv } from './sarvamClient';
import { toSpeakable } from './speakable';

const TtsResponse = z.object({ audios: z.array(z.string().min(1)).min(1) });

const CACHE_MAX = 100;
const cache = new Map<string, string>();
const warmed = new Set<AppLanguage>();

/** For tests. */
export function resetTtsCache(): void {
  cache.clear();
  cacheChars = 0;
  warmed.clear();
}

function cacheGet(key: string): string | undefined {
  const v = cache.get(key);
  if (v !== undefined) {
    cache.delete(key);
    cache.set(key, v); // LRU bump
  }
  return v;
}

const CACHE_MAX_CHARS = 40 * 1024 * 1024; // bound memory, not just entry count
let cacheChars = 0;

function cacheSet(key: string, value: string): void {
  if (value.length > CACHE_MAX_CHARS / 10) return;
  cache.set(key, value);
  cacheChars += value.length;
  while (cache.size > CACHE_MAX || cacheChars > CACHE_MAX_CHARS) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cacheChars -= cache.get(oldest)?.length ?? 0;
    cache.delete(oldest);
  }
}

export function ttsLanguageCode(lang: AppLanguage): 'hi-IN' | 'en-IN' {
  return lang === 'en' ? 'en-IN' : 'hi-IN';
}

async function callTts(speakable: string, lang: AppLanguage): Promise<string> {
  const env = voiceEnv('TTS_FAILED');
  const raw = await sarvamFetch('/text-to-speech', {
    json: true,
    timeoutMs: 10_000,
    errorCode: 'TTS_FAILED',
    body: () =>
      JSON.stringify({
        text: speakable,
        language_code: ttsLanguageCode(lang),
        model: env.SARVAM_TTS_MODEL,
        speaker: env.SARVAM_TTS_SPEAKER,
        pace: env.SARVAM_TTS_PACE,
        speech_sample_rate: 22050,
        // Sarvam's own text normalisation for mixed Hindi/English, numbers and abbreviations.
        enable_preprocessing: true,
      }),
  });
  const parsed = TtsResponse.safeParse(raw);
  const audio = parsed.success ? parsed.data.audios[0] : undefined;
  if (!audio || !/^[A-Za-z0-9+/=\s]+$/.test(audio)) throw new ApiError('TTS_FAILED');
  return audio.replace(/\s+/g, '');
}

/** Pre-warm the fixed prompts once per language, in the background (VOICE_PIPELINE §4). */
function prewarm(lang: AppLanguage): void {
  if (warmed.has(lang) || process.env.NODE_ENV === 'test') return;
  warmed.add(lang);
  void (async () => {
    for (const p of Object.values(FIXED_PROMPTS)) {
      await synthesize(ttsForm(p, lang), lang).catch(() => undefined);
    }
  })();
}

export async function synthesize(
  text: string,
  lang: AppLanguage,
): Promise<{ audioBase64: string; mimeType: 'audio/wav'; cached: boolean }> {
  const env = voiceEnv('TTS_FAILED');
  const speakable = toSpeakable(text, lang);
  if (!speakable) throw new ApiError('VALIDATION_ERROR', { message: 'Nothing to speak' });
  const key = createHash('sha1')
    .update(`${env.SARVAM_TTS_MODEL}|${env.SARVAM_TTS_SPEAKER}|${env.SARVAM_TTS_PACE}|${lang}|${speakable}`)
    .digest('hex');

  const hit = cacheGet(key);
  if (hit) return { audioBase64: hit, mimeType: 'audio/wav', cached: true };

  const audio = await callTts(speakable, lang);
  cacheSet(key, audio);
  log.debug('tts_cached', { size: cache.size });
  prewarm(lang);
  return { audioBase64: audio, mimeType: 'audio/wav', cached: false };
}
