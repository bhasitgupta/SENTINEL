import 'server-only';
import { z } from 'zod';

import { ApiError } from '@/lib/http/errors';
import { log } from '@/lib/log';
import type { AppLanguage } from '@/lib/schemas/common';

const URL_TRANSCRIBE = 'https://api.groq.com/openai/v1/audio/transcriptions';

const GroqResponse = z.object({
  text: z.string(),
  language: z.string().nullish(),
  segments: z
    .array(z.object({ no_speech_prob: z.number().optional(), avg_logprob: z.number().optional() }).loose())
    .nullish(),
});

/**
 * Vocabulary prompt per app language. Whisper uses it as context: it biases spelling (Roman
 * Hinglish vs Devanagari) and helps with scam words (OTP, KYC, UPI) without forcing a language.
 */
const PROMPTS: Record<AppLanguage, string> = {
  en: 'A bank officer called about my account. He asked for the OTP and UPI PIN. KYC, Aadhaar, CBI, police, courier, refund, rupees.',
  hi: 'बैंक से फ़ोन आया, उन्होंने ओटीपी और यूपीआई पिन मांगा। केवाईसी, आधार, पुलिस, सीबीआई, पैसे।',
  hinglish: 'Haan, unhone call kiya aur paise maange. OTP nahi bataya. Bank, KYC, UPI, Aadhaar, police, CBI.',
};

/** Whisper language to force when auto-detection lands on the wrong language or script. */
export function fallbackWhisperLanguage(lang: AppLanguage): 'en' | 'hi' {
  return lang === 'en' ? 'en' : 'hi';
}

/** Kept for callers/tests that want the prompt and forced language for a given app language. */
export function groqSttParams(lang: AppLanguage): { language: 'en' | 'hi'; prompt: string } {
  return { language: fallbackWhisperLanguage(lang), prompt: PROMPTS[lang] };
}

/** Whisper's well-known outputs for silence or noise. */
const HALLUCINATIONS = [
  /^(thank you|thanks)( (so much|for watching|for listening))?[.!]?$/i,
  /^(please )?(like and )?subscribe/i,
  /^subtitles? by/i,
  /^(you|bye)[.!]?$/i,
  /^(धन्यवाद|शुक्रिया)[।.!]?$/,
  /^\.+$/,
];

export function isHallucination(text: string): boolean {
  const t = text.trim();
  return t === '' || HALLUCINATIONS.some((re) => re.test(t));
}

const ARABIC_SCRIPT = /[؀-ۿ]/;

/** Auto-detected result we should not trust: Urdu script, or a language other than English / Hindi. */
export function needsForcedRetry(text: string, language: string | null | undefined): boolean {
  if (ARABIC_SCRIPT.test(text)) return true;
  const l = (language ?? '').toLowerCase();
  if (!l) return false;
  return !(l.startsWith('en') || l.startsWith('hi'));
}

function mostlySilent(segments: z.infer<typeof GroqResponse>['segments']): boolean {
  if (!segments || segments.length === 0) return false;
  return segments.every((s) => (s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -0.8);
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function callWhisper(
  wav: Uint8Array,
  cfg: { apiKey: string; model: string },
  opts: { prompt: string; language?: 'en' | 'hi' },
): Promise<z.infer<typeof GroqResponse>> {
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    try {
      const form = new FormData();
      form.set('file', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'audio.wav');
      form.set('model', cfg.model);
      form.set('temperature', '0');
      form.set('response_format', 'verbose_json');
      form.set('prompt', opts.prompt);
      if (opts.language) form.set('language', opts.language);

      const res = await fetch(URL_TRANSCRIBE, {
        method: 'POST',
        headers: { authorization: `Bearer ${cfg.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(15_000),
        redirect: 'error',
        cache: 'no-store',
      });
      log.info('groq_stt_call', {
        status: res.status,
        ms: Date.now() - started,
        attempt,
        forced: Boolean(opts.language),
      });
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
      return parsed.data;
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

/**
 * Groq Whisper speech-to-text. Auto-detects the spoken language (people often answer in English
 * even when the app is in Hindi, and vice versa). If Whisper lands on Urdu script or another
 * language, it retries once with the language forced from the app setting.
 */
export async function groqTranscribe(
  wav: Uint8Array,
  lang: AppLanguage,
  cfg: { apiKey: string; model: string },
): Promise<{ text: string; language: string | null }> {
  let out = await callWhisper(wav, cfg, { prompt: PROMPTS[lang] });
  if (needsForcedRetry(out.text, out.language)) {
    const forced = fallbackWhisperLanguage(lang);
    log.info('groq_stt_forced_retry', { detected: out.language ?? null, forced });
    out = await callWhisper(wav, cfg, { prompt: PROMPTS[lang], language: forced });
    out = { ...out, language: out.language ?? forced };
  }
  if (mostlySilent(out.segments) || isHallucination(out.text))
    return { text: '', language: out.language ?? null };
  return { text: out.text, language: out.language ?? null };
}
