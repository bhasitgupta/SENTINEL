import { describe, expect, it } from 'vitest';
import { encodeWavBytes, rms } from '@/lib/client/wav';
import { assertWavDuration, parseWav } from '@/lib/voice/wavInfo';
import { toSpeakable } from '@/lib/voice/speakable';
import { numberToWords } from '@/lib/voice/numberWords';
import { cleanTranscript, sttParams } from '@/lib/voice/stt';
import { ApiError } from '@/lib/http/errors';

describe('wav encoding', () => {
  it('writes a correct 16 kHz mono 16-bit header; 1 s → 32,044 bytes', () => {
    const bytes = encodeWavBytes(new Float32Array(16000));
    expect(bytes.byteLength).toBe(32044);
    const ascii = (o: number): string => String.fromCharCode(...bytes.slice(o, o + 4));
    expect(ascii(0)).toBe('RIFF');
    expect(ascii(8)).toBe('WAVE');
    const v = new DataView(bytes.buffer);
    expect(v.getUint16(20, true)).toBe(1);
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint16(34, true)).toBe(16);
  });
  it('clamps samples to [-1, 1]', () => {
    const v = new DataView(encodeWavBytes(new Float32Array([2, -2])).buffer);
    expect(v.getInt16(44, true)).toBe(32767);
    expect(v.getInt16(46, true)).toBe(-32768);
  });
  it('rms of silence is 0 and of a full-scale square is 1', () => {
    expect(rms(new Float32Array(10))).toBe(0);
    expect(rms(new Float32Array([1, -1, 1, -1]))).toBe(1);
  });
});

describe('wavInfo', () => {
  const wavOf = (seconds: number): Uint8Array =>
    encodeWavBytes(new Float32Array(Math.round(16000 * seconds)));

  it('computes duration from the header', () => {
    expect(parseWav(wavOf(5)).durationMs).toBe(5000);
  });
  it('rejects < 1.5 s and > 29 s', () => {
    expect(() => assertWavDuration(parseWav(wavOf(1)))).toThrow(ApiError);
    expect(() => assertWavDuration(parseWav(wavOf(30)))).toThrowError(/too long/i);
    expect(() => assertWavDuration(parseWav(wavOf(10)))).not.toThrow();
  });
  it('rejects non-WAV bytes and forged sizes are clamped', () => {
    expect(() => parseWav(new Uint8Array(100))).toThrow(ApiError);
    const b = wavOf(2);
    new DataView(b.buffer).setUint32(40, 0x7fffffff, true); // claims a huge data chunk
    expect(parseWav(b).durationMs).toBe(2000);
  });
});

describe('speakable', () => {
  it('says ₹ amounts in words (hinglish)', () => {
    expect(toSpeakable('₹50,000', 'hinglish')).toBe('pachaas hazaar rupaye');
  });
  it('uses Devanagari words for Devanagari text', () => {
    expect(toSpeakable('उन्होंने ₹1,25,000 मांगे', 'hi')).toBe('उन्होंने एक लाख पच्चीस हज़ार रुपये मांगे');
  });
  it('reads 1930 digit by digit, only in TTS text', () => {
    expect(toSpeakable('Shak ho toh 1930 par call karein.', 'hinglish')).toBe(
      'Shak ho toh ek nau teen shunya par call karein.',
    );
    expect(toSpeakable('शक हो तो 1930 पर कॉल करें।', 'hi')).toContain('एक नौ तीन शून्य');
    expect(toSpeakable('If in doubt, call 1930.', 'en')).toBe('If in doubt, call one nine three zero.');
  });
  it('strips emojis and markdown', () => {
    expect(toSpeakable('⚠️ **Ruk jaiye** 👉', 'hinglish')).toBe('Ruk jaiye');
  });
  it('number words', () => {
    expect(numberToWords(2_50_00_000, 'en')).toBe('two crore fifty lakh');
    expect(numberToWords(99, 'roman')).toBe('ninyaanave');
    expect(numberToWords(1_000_000_000, 'en')).toBe('1000000000');
  });
});

describe('stt helpers', () => {
  it('maps languages to Sarvam params', () => {
    expect(sttParams('hinglish')).toEqual({ mode: 'codemix', languageCode: 'unknown' });
    expect(sttParams('hi')).toEqual({ mode: 'transcribe', languageCode: 'unknown' });
    expect(sttParams('en')).toEqual({ mode: 'transcribe', languageCode: 'unknown' });
  });
  it('flags transcripts under 3 words as unclear', () => {
    expect(cleanTranscript('  haan  ji ').unclear).toBe(true);
    expect(cleanTranscript('CBI wale ne call kiya').unclear).toBe(false);
  });
});

describe('STT provider order', () => {
  it('Sarvam first by default, Groq as fallback; only configured providers', async () => {
    const { sttOrder } = await import('@/lib/voice/stt');
    expect(sttOrder({ SARVAM_API_KEY: 's', GROQ_API_KEY: 'g' })).toEqual(['sarvam', 'groq']);
    expect(sttOrder({ SARVAM_API_KEY: 's', GROQ_API_KEY: 'g', STT_PROVIDER: 'groq' })).toEqual([
      'groq',
      'sarvam',
    ]);
    expect(sttOrder({ GROQ_API_KEY: 'g' })).toEqual(['groq']);
    expect(sttOrder({})).toEqual([]);
  });

  it('Whisper params per language', async () => {
    const { groqSttParams } = await import('@/lib/voice/groqStt');
    expect(groqSttParams('en').language).toBe('en');
    expect(groqSttParams('hi').language).toBe('hi');
    expect(groqSttParams('hinglish').language).toBe('hi');
    expect(groqSttParams('hinglish').prompt).toMatch(/OTP/);
    expect(groqSttParams('hi').prompt).toMatch(/[\u0900-\u097F]/);
  });

  it('Whisper retry and hallucination guards', async () => {
    const { needsForcedRetry, isHallucination } = await import('@/lib/voice/groqStt');
    expect(needsForcedRetry('بینک', 'urdu')).toBe(true);
    expect(needsForcedRetry('Bank ne call kiya', 'nepali')).toBe(true);
    expect(needsForcedRetry('Bank ne call kiya', 'hindi')).toBe(false);
    expect(needsForcedRetry('The bank called', 'English')).toBe(false);
    expect(isHallucination('Thank you.')).toBe(true);
    expect(isHallucination('धन्यवाद।')).toBe(true);
    expect(isHallucination('Thank you, the bank asked for my OTP')).toBe(false);
  });
});

describe('spoken language', () => {
  it('tells English, Hinglish and Hindi apart', async () => {
    const { spokenLanguage } = await import('@/lib/voice/spokenLanguage');
    expect(spokenLanguage('A man from my bank asked for the OTP', 'english')).toBe('en');
    expect(spokenLanguage('Bank wale ne OTP maanga aur bola account band ho jayega', 'english')).toBe(
      'hinglish',
    );
    expect(spokenLanguage('CBI wale ne video call kiya', 'hindi')).toBe('hinglish');
    expect(spokenLanguage('बैंक वाले ने ओटीपी मांगा', 'hindi')).toBe('hi');
    expect(spokenLanguage('Hello there friend', null)).toBeNull();
    expect(spokenLanguage('', 'english')).toBeNull();
  });

  it('follows only across the English / Hindi-family line', async () => {
    const { languageToFollow } = await import('@/lib/voice/spokenLanguage');
    expect(languageToFollow('hinglish', 'en')).toBe('en');
    expect(languageToFollow('en', 'hi')).toBe('hi');
    expect(languageToFollow('en', 'hinglish')).toBe('hinglish');
    expect(languageToFollow('hinglish', 'hi')).toBeNull();
    expect(languageToFollow('hi', 'hinglish')).toBeNull();
    expect(languageToFollow('en', null)).toBeNull();
  });
});

describe('browser voice choice', () => {
  const v = (name: string, lang: string, localService = true) => ({ name, lang, localService });
  it('prefers natural female voices over the first robotic one', async () => {
    const { pickVoice } = await import('@/lib/client/voices');
    const hi = [
      v('Microsoft Hemant - Hindi (India)', 'hi-IN'),
      v('Microsoft Kalpana - Hindi (India)', 'hi-IN'),
      v('Microsoft Swara Online (Natural) - Hindi (India)', 'hi-IN', false),
    ];
    expect(pickVoice(hi, 'hi')?.name).toMatch(/Swara/);
    expect(pickVoice(hi, 'hinglish')?.name).toMatch(/Swara/);
    const en = [
      v('Microsoft Ravi - English (India)', 'en-IN'),
      v('Google UK English Male', 'en-GB', false),
      v('Microsoft Neerja Online (Natural) - English (India)', 'en-IN', false),
    ];
    expect(pickVoice(en, 'en')?.name).toMatch(/Neerja/);
    expect(pickVoice([v('Google हिन्दी', 'hi-IN', false), v('Microsoft Hemant', 'hi-IN')], 'hi')?.name).toBe(
      'Google हिन्दी',
    );
    expect(pickVoice([v('Thomas', 'fr-FR')], 'en')).toBeNull();
  });

  it('splits long text into sentence chunks', async () => {
    const { speechChunks } = await import('@/lib/client/voices');
    expect(speechChunks('Yeh dhokha hai. Phone kaat dijiye! 1930 par call karein.')).toEqual([
      'Yeh dhokha hai.',
      'Phone kaat dijiye!',
      '1930 par call karein.',
    ]);
    const long = speechChunks('a '.repeat(200), 50);
    expect(long.every((c) => c.length <= 50)).toBe(true);
  });
});
