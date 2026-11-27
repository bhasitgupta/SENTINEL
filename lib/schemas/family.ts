import { z } from 'zod';
import { AppLanguage } from './common';

export const MAX_CONTACTS = 3;

/** Normalise an Indian mobile number to E.164 (+91XXXXXXXXXX). Returns null if invalid. */
export function normalizeIndianPhone(input: string): string | null {
  const compact = input.replace(/[\s\-().]/g, '');
  const m = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(compact);
  return m ? `+91${m[1]}` : null;
}

/** Letters in any script, marks, spaces, dot, apostrophe, hyphen. No markup or control characters. */
const safeText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[\p{L}\p{M}\s.'-]*$/u, 'Only letters allowed');

export const ContactInput = z.object({
  name: safeText(60).min(1),
  relation: safeText(30).default(''),
  phone: z
    .string()
    .max(20)
    .transform((v, ctx) => {
      const e164 = normalizeIndianPhone(v);
      if (!e164) {
        ctx.addIssue({ code: 'custom', message: 'Invalid Indian mobile number' });
        return z.NEVER;
      }
      return e164;
    }),
});

export const FamilyInput = z.object({
  profile: z.object({ name: safeText(60).default(''), language: AppLanguage }),
  contacts: z.array(ContactInput).max(MAX_CONTACTS),
});
export type FamilyInput = z.infer<typeof FamilyInput>;
export type FamilyInputRaw = z.input<typeof FamilyInput>;

export const Contact = z.object({
  id: z.string(),
  name: z.string(),
  relation: z.string(),
  phone: z.string(),
});
export type Contact = z.infer<typeof Contact>;

export const FamilyDto = z.object({
  profile: z.object({ name: z.string(), language: AppLanguage }).nullable(),
  contacts: z.array(Contact),
});
export type FamilyDto = z.infer<typeof FamilyDto>;
