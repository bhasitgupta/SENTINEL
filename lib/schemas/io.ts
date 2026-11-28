import { z } from 'zod';
import { AppLanguage, PatternId, Risk, Source, Uuid } from './common';

/* ---------- transcribe ---------- */
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
export const MIN_AUDIO_MS = 1500;
export const MAX_AUDIO_MS = 29_000;

export const TranscribeResponse = z.object({
  transcript: z.string(),
  detectedLanguage: z.string().nullable(),
  /** The app language the person actually spoke, when it can be told apart. */
  spokenLanguage: AppLanguage.nullable().default(null),
  unclear: z.boolean(),
  durationMs: z.number().int().nonnegative(),
});
export type TranscribeResponse = z.infer<typeof TranscribeResponse>;

/* ---------- speak ---------- */
export const MAX_SPEAK_CHARS = 600;

export const SpeakRequest = z.object({
  text: z.string().trim().min(1).max(MAX_SPEAK_CHARS),
  language: AppLanguage,
});
export type SpeakRequest = z.infer<typeof SpeakRequest>;

export const SpeakResponse = z.object({
  audioBase64: z.string().min(1),
  mimeType: z.string(),
  cached: z.boolean(),
});
export type SpeakResponse = z.infer<typeof SpeakResponse>;

/* ---------- checks ---------- */
export const NewCheck = z.object({
  checkId: Uuid,
  language: AppLanguage,
  pattern: PatternId,
  risk: Risk,
  alreadyPaid: z.boolean(),
  familyAlerted: z.boolean().default(false),
  summary: z.string().trim().max(300).default(''),
  source: Source,
  turnCount: z.number().int().min(0).max(50).optional(),
  latencyMs: z.number().int().min(0).max(600_000).optional(),
});
export type NewCheck = z.infer<typeof NewCheck>;
export type NewCheckInput = z.input<typeof NewCheck>;

export const CheckPatch = z
  .object({ familyAlerted: z.boolean().optional(), helpful: z.boolean().optional() })
  .refine((p) => p.familyAlerted !== undefined || p.helpful !== undefined, {
    message: 'Nothing to update',
  });
export type CheckPatch = z.infer<typeof CheckPatch>;

export const CheckRow = z.object({
  id: z.string(),
  createdAt: z.string(),
  pattern: PatternId,
  risk: Risk,
  alreadyPaid: z.boolean(),
  familyAlerted: z.boolean(),
  helpful: z.boolean().nullable(),
  summary: z.string(),
});
export type CheckRow = z.infer<typeof CheckRow>;

export const ListChecksResponse = z.object({ items: z.array(CheckRow) });
export type ListChecksResponse = z.infer<typeof ListChecksResponse>;

export const SaveCheckResponse = z.object({ id: z.string() });
export const OkResponse = z.object({ ok: z.literal(true) });

/* ---------- health ---------- */
export const HealthResponse = z.object({
  status: z.literal('ok'),
  version: z.string(),
  time: z.string(),
  checks: z.object({
    sarvamKey: z.boolean(),
    llmKey: z.boolean(),
    db: z.enum(['ok', 'unconfigured', 'down']),
  }),
});
export type HealthResponse = z.infer<typeof HealthResponse>;
