import { z } from 'zod';

export const AppLanguage = z.enum(['hi', 'hinglish', 'en']);
export type AppLanguage = z.infer<typeof AppLanguage>;

export const Risk = z.enum(['high', 'medium', 'low']);
export type Risk = z.infer<typeof Risk>;

export const PATTERN_IDS = [
  'digital_arrest',
  'kyc_block',
  'electricity_cut',
  'lottery_prize',
  'investment_tip',
  'family_emergency',
  'otp_pin_request',
  'remote_access',
  'courier_parcel',
  'job_task',
  'refund_cashback',
  'unknown',
  'likely_genuine',
] as const;
export const PatternId = z.enum(PATTERN_IDS);
export type PatternId = z.infer<typeof PatternId>;

export const StepKind = z.enum(['follow_up', 'confirm', 'verdict']);
export type StepKind = z.infer<typeof StepKind>;

export const TurnStep = z.enum(['follow_up', 'confirm', 'verdict', 'correction']);
export type TurnStep = z.infer<typeof TurnStep>;

export const MAX_TURN_CHARS = 1000;

export const Turn = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(MAX_TURN_CHARS),
  step: TurnStep.optional(),
});
export type Turn = z.infer<typeof Turn>;

/** UUID as produced by crypto.randomUUID(). */
export const Uuid = z.uuid();

export const Source = z.enum(['llm', 'rules', 'demo_fallback']);
export type Source = z.infer<typeof Source>;

export const DemoScenarioId = z.enum(['digital_arrest', 'kyc_block', 'genuine_bank', 'already_paid']);
export type DemoScenarioId = z.infer<typeof DemoScenarioId>;

export const ApiErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
