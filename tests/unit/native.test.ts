import { afterEach, describe, expect, it, vi } from 'vitest';
import { appOrigins, corsHeaders, isAppOrigin } from '@/lib/http/cors';
import { guardCopy } from '@/lib/i18n/guard';
import { nativeLocale } from '@/lib/native/voice';

/** Reason codes produced by android/.../guard/FraudScorer.java and the call screening service. */
const NATIVE_REASONS = [
  'otp_ask',
  'pin_ask',
  'remote_app',
  'arrest_threat',
  'apk_link',
  'account_block',
  'kyc',
  'lottery',
  'refund',
  'job_task',
  'investment',
  'electricity',
  'money_ask',
  'courier',
  'link',
  'urgency',
  'personal_number_bank',
  'unknown_caller',
  'international',
  'telemarketer',
  'hidden',
  'spoofed',
];

describe('native app origins (CORS)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('allows only the Android and iOS app origins by default', () => {
    expect(isAppOrigin('https://localhost')).toBe(true);
    expect(isAppOrigin('capacitor://localhost')).toBe(true);
    expect(isAppOrigin('https://evil.example')).toBe(false);
    expect(isAppOrigin('http://localhost')).toBe(false);
    expect(isAppOrigin(null)).toBe(false);
  });

  it('APP_ORIGINS overrides the list and ignores junk', () => {
    vi.stubEnv('APP_ORIGINS', 'capacitor://localhost, not a url, https://app.example');
    expect(appOrigins()).toEqual(['capacitor://localhost', 'https://app.example']);
  });

  it('echoes the origin and allows the device header', () => {
    const h = corsHeaders('https://localhost');
    expect(h['Access-Control-Allow-Origin']).toBe('https://localhost');
    expect(h['Access-Control-Allow-Headers']).toContain('x-device-id');
    expect(h.Vary).toBe('Origin');
  });
});

describe('Android guard copy', () => {
  it('translates every native reason code in all three languages', () => {
    for (const lang of ['hi', 'hinglish', 'en'] as const) {
      const g = guardCopy(lang);
      for (const code of NATIVE_REASONS) expect(g.reasons[code], `${lang}:${code}`).toBeTruthy();
    }
  });
});

describe('phone voice locale', () => {
  it('uses Hindi (India) for Hindi and Hinglish, Indian English for English', () => {
    expect(nativeLocale('hi')).toBe('hi-IN');
    expect(nativeLocale('hinglish')).toBe('hi-IN');
    expect(nativeLocale('en')).toBe('en-IN');
  });
});
