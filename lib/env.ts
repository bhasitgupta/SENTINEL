import 'server-only';
import { z } from 'zod';

/** Treat empty strings from .env files as "not set". */
const opt = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema);

const EnvSchema = z.object({
  SARVAM_API_KEY: opt(z.string().min(10).optional()),
  SARVAM_STT_MODEL: opt(z.string().min(1).default('saaras:v3')),
  SARVAM_TTS_MODEL: opt(z.string().min(1).default('bulbul:v3')),
  // Female Indian voice by default (bulbul:v3's own default, shubh, is male).
  SARVAM_TTS_SPEAKER: opt(z.string().min(1).default('priya')),
  SARVAM_TTS_PACE: opt(z.coerce.number().min(0.5).max(2).default(0.9)),
  LLM_BASE_URL: z.url({ protocol: /^https?$/ }),
  LLM_API_KEY: z.string().min(10),
  LLM_MODEL: z.string().min(1),
  LLM_REASONING_EFFORT: opt(z.enum(['low', 'medium', 'high']).optional()),
  GROQ_API_KEY: opt(z.string().min(10).optional()),
  GROQ_STT_MODEL: opt(z.string().min(1).default('whisper-large-v3')),
  STT_PROVIDER: opt(z.enum(['sarvam', 'groq']).optional()),
  SUPABASE_URL: opt(z.url({ protocol: /^https?$/ }).optional()),
  SUPABASE_SERVICE_ROLE_KEY: opt(z.string().min(20).optional()),
  RATE_LIMIT_PER_MIN: opt(z.coerce.number().int().min(1).max(1000).default(30)),
  LOG_LEVEL: opt(z.enum(['debug', 'info', 'warn', 'error']).default('info')),
});
export type Env = z.infer<typeof EnvSchema>;

let cached: Env | null = null;

/**
 * Lazily validated env. Runs on first use at request time (never at import or build time), and
 * throws a clear error that lists the missing variable NAMES only, never their values.
 */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((i) => String(i.path[0] ?? '?')))];
    throw new Error(`Invalid or missing environment variables: ${names.join(', ')}`);
  }
  cached = parsed.data;
  return cached;
}

/** For tests only. */
export function resetEnvCache(): void {
  cached = null;
}

/** Cheap presence checks that never throw (used by /api/health and optional features). */
export function envPresence(): { sarvamKey: boolean; groqKey: boolean; llmKey: boolean; db: boolean } {
  const has = (k: string): boolean => Boolean(process.env[k]?.trim());
  return {
    sarvamKey: has('SARVAM_API_KEY'),
    groqKey: has('GROQ_API_KEY'),
    llmKey: has('LLM_API_KEY') && has('LLM_BASE_URL') && has('LLM_MODEL'),
    db: has('SUPABASE_URL') && has('SUPABASE_SERVICE_ROLE_KEY'),
  };
}

/** Rate limit and log level never require the provider keys. */
export function softConfig(): { rateLimitPerMin: number; logLevel: Env['LOG_LEVEL'] } {
  const n = Number(process.env.RATE_LIMIT_PER_MIN);
  const lvl = process.env.LOG_LEVEL;
  return {
    rateLimitPerMin: Number.isInteger(n) && n > 0 && n <= 1000 ? n : 30,
    logLevel: lvl === 'debug' || lvl === 'warn' || lvl === 'error' ? lvl : 'info',
  };
}
