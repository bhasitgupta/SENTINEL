import { describe, expect, it } from 'vitest';
import { detectAlreadyPaid, evaluateRules, extractAmount } from '@/lib/scam/rules';
import { normalize } from '@/lib/scam/normalize';

describe('evaluateRules (TEST_PLAN R1–R10)', () => {
  const cases: [string, string, 'high' | 'medium' | null, string | null][] = [
    ['R1', 'CBI wale ne video call pe rehne ko kaha aur 50000 transfer karne bola', 'high', 'digital_arrest'],
    ['R2', 'bank wale ne OTP maanga', 'high', 'otp_pin_request'],
    ['R3', 'मुझे पुलिस ने वीडियो कॉल पर गिरफ्तार करने की धमकी दी', 'high', 'digital_arrest'],
    ['R4', 'KYC update nahi kiya toh account aaj band ho jayega, link bheja', 'high', 'kyc_block'],
    ['R5', 'aaj raat 9:30 baje bijli kat jayegi, is number par call karo', 'high', 'electricity_cut'],
    ['R6', 'AnyDesk download karne ko bola', 'high', 'remote_access'],
    ['R7', 'beta ka accident hua naye number se call aaya paise bhejo', 'high', 'family_emergency'],
    ['R8', 'meri beti ne call kiya khana kha liya kya', null, null],
    ['R9', 'bank se call aaya tha', null, null],
    ['R10', '', null, null],
  ];
  it.each(cases)('%s', (_id, text, risk, pattern) => {
    const r = evaluateRules(text);
    expect(r.risk).toBe(risk);
    expect(r.topPattern).toBe(pattern);
  });

  it('one weight-2 signal alone is medium', () => {
    expect(evaluateRules('ek parcel aaya hai').risk).toBe('medium');
  });

  it('two weight-1 hits from one rule count once', () => {
    expect(evaluateRules('bank manager se mila').risk).toBeNull();
  });

  it('covers secrecy, guaranteed returns, lottery fee, QR refund, task deposit', () => {
    expect(evaluateRules("He said don't tell anyone").risk).toBe('high');
    expect(evaluateRules('guaranteed double return milega').topPattern).toBe('investment_tip');
    expect(evaluateRules('KBC lottery jeet gaye, processing fee bhejo').topPattern).toBe('lottery_prize');
    expect(evaluateRules('refund ke liye QR scan karo').topPattern).toBe('refund_cashback');
    expect(evaluateRules('youtube like task karo, pehle 500 deposit karo').topPattern).toBe('job_task');
  });

  it('never throws on odd input', () => {
    expect(() => evaluateRules('🙂🙂 !!! ### ₹₹')).not.toThrow();
    expect(evaluateRules('x'.repeat(5000)).risk).toBeNull();
  });
});

describe('normalize', () => {
  it('maps Devanagari keywords to Roman', () => {
    expect(normalize('पुलिस ओटीपी वीडियो कॉल बैंक')).toBe('police otp video call bank');
  });
  it('lowercases and strips punctuation', () => {
    expect(normalize('  OTP!!  Batao?? ')).toBe('otp batao');
  });
});

describe('detectAlreadyPaid / extractAmount', () => {
  it('detects paid phrases', () => {
    expect(detectAlreadyPaid('Maine PhonePe se ₹20,000 bhej diye')).toBe(true);
    expect(detectAlreadyPaid('maine paise bhej diye')).toBe(true);
    expect(detectAlreadyPaid('I already sent the money')).toBe(true);
    expect(detectAlreadyPaid('OTP bata diya')).toBe(true);
    expect(detectAlreadyPaid('abhi tak paise nahi bheje')).toBe(false);
  });
  it('extracts rupee amounts', () => {
    expect(extractAmount('₹50,000 maange')).toBe(50000);
    expect(extractAmount('Rs. 1200 bhejo')).toBe(1200);
    expect(extractAmount('20000 rupaye')).toBe(20000);
    expect(extractAmount('koi amount nahi')).toBeNull();
  });
});
