import { z } from 'zod';
import { AppLanguage, DemoScenarioId, PatternId, Risk, Source, Turn, Uuid } from './common';

export const AnalyzeRequest = z
  .object({
    checkId: Uuid,
    language: AppLanguage,
    turns: z.array(Turn).min(1).max(12),
    followUpsAsked: z.number().int().min(0).max(10).default(0),
    correctionsAsked: z.number().int().min(0).max(10).default(0),
    readbackConfirmed: z.boolean().default(false),
    demoScenarioId: DemoScenarioId.nullable().optional(),
  })
  .refine((r) => r.turns[r.turns.length - 1]?.role === 'user', {
    message: 'Last turn must be from the user',
    path: ['turns'],
  });
export type AnalyzeRequest = z.infer<typeof AnalyzeRequest>;
export type AnalyzeRequestInput = z.input<typeof AnalyzeRequest>;

/** Raw verdict as produced by the LLM. Lenient: bad optional fields degrade to safe defaults. */
export const LLMVerdict = z.object({
  pattern: PatternId.catch('unknown'),
  risk: Risk,
  verdictText: z.string().min(1).max(600),
  oneAction: z.string().max(120).catch(''),
  alreadyPaid: z.boolean().catch(false),
  amount: z.number().positive().finite().nullable().catch(null),
  paymentMethod: z.string().max(60).nullable().catch(null),
  callerClaim: z.string().max(80).nullable().catch(null),
  callerContact: z.string().max(60).nullable().catch(null),
  summary: z.string().max(400).catch(''),
  confidence: z.number().min(0).max(1).catch(0.5),
});
export type LLMVerdict = z.infer<typeof LLMVerdict>;

export const LLMOutput = z.object({
  step: z.enum(['follow_up', 'confirm', 'verdict']),
  say: z.string().min(1).max(800),
  ttsText: z.string().max(1000).optional().catch(undefined),
  verdict: LLMVerdict.nullable().catch(null),
});
export type LLMOutput = z.infer<typeof LLMOutput>;

export const PatternLabel = z.object({ hi: z.string(), hinglish: z.string(), en: z.string() });
export type PatternLabel = z.infer<typeof PatternLabel>;

export const Verdict = z.object({
  pattern: PatternId,
  patternLabel: PatternLabel,
  risk: Risk,
  verdictText: z.string(),
  oneAction: z.string(),
  alreadyPaid: z.boolean(),
  amount: z.number().nullable(),
  paymentMethod: z.string().nullable(),
  callerClaim: z.string().nullable(),
  callerContact: z.string().nullable(),
  summary: z.string().max(300),
  confidence: z.number().min(0).max(1),
});
export type Verdict = z.infer<typeof Verdict>;

export const Complaint = z.object({
  text: z.string(),
  fields: z.record(z.string(), z.string()),
});
export type Complaint = z.infer<typeof Complaint>;

const FollowUpRes = z.object({
  step: z.literal('follow_up'),
  say: z.string(),
  ttsText: z.string(),
  followUpsAsked: z.number().int(),
  source: Source,
});
const ConfirmRes = z.object({
  step: z.literal('confirm'),
  say: z.string(),
  ttsText: z.string(),
  source: Source,
});
const VerdictRes = z.object({
  step: z.literal('verdict'),
  say: z.string(),
  ttsText: z.string(),
  verdict: Verdict,
  complaint: Complaint.nullable(),
  ruleHits: z.array(z.string()),
  source: Source,
});

export const AnalyzeResponse = z.discriminatedUnion('step', [FollowUpRes, ConfirmRes, VerdictRes]);
export type AnalyzeResponse = z.infer<typeof AnalyzeResponse>;
export type VerdictResponse = z.infer<typeof VerdictRes>;
