import type { AppLanguage, DemoScenarioId, PatternId, Risk, Turn } from '@/lib/schemas/common';
import type { VerdictResponse } from '@/lib/schemas/analyze';
import type { Tri } from '@/lib/i18n/prompts';
import { finalizeVerdict, templateVerdict } from '@/lib/scam/verdict';

/**
 * Demo scenarios (FR-80..82). Isomorphic: the client injects these transcripts and scripted answers,
 * and uses the stored fallback verdict if the network or the LLM is down, so the demo never breaks.
 */
export interface DemoScenario {
  id: DemoScenarioId;
  icon: string;
  title: Tri;
  blurb: Tri;
  transcript: Tri;
  followUpAnswers: Tri[];
  confirmAnswer: Tri;
  fallback: {
    pattern: PatternId;
    risk: Risk;
    alreadyPaid: boolean;
    amount: number | null;
    paymentMethod: string | null;
    callerClaim: string | null;
    summary: string;
  };
}

const YES: Tri = { hinglish: 'Haan, sahi hai.', hi: 'हाँ, सही है।', en: "Yes, that's right." };

export const SCENARIOS: readonly DemoScenario[] = [
  {
    id: 'digital_arrest',
    icon: '👮',
    title: { hinglish: 'Nakli CBI officer', hi: 'नक़ली CBI अफ़सर', en: 'Fake CBI officer' },
    blurb: {
      hinglish: 'Video call par "digital arrest" ki dhamki',
      hi: 'वीडियो कॉल पर "डिजिटल अरेस्ट" की धमकी',
      en: 'A "digital arrest" threat on video call',
    },
    transcript: {
      hinglish:
        'Ek aadmi ne video call kiya, bola woh CBI officer hai. Mera Aadhaar money laundering case mein hai. Kisi ko mat batana bola.',
      hi: 'एक आदमी ने वीडियो कॉल किया, बोला वह CBI अफ़सर है। मेरा आधार मनी लॉन्ड्रिंग केस में है। किसी को मत बताना बोला।',
      en: 'A man video called me saying he is a CBI officer. He said my Aadhaar is in a money laundering case and told me not to tell anyone.',
    },
    followUpAnswers: [
      {
        hinglish: 'Unhone pachaas hazaar rupaye verify karne ke liye bhejne ko bola.',
        hi: 'उन्होंने पचास हज़ार रुपये वेरिफ़ाई करने के लिए भेजने को बोला।',
        en: 'He asked me to send 50,000 rupees to verify my account.',
      },
      {
        hinglish: 'Abhi tak paise nahi bheje hain.',
        hi: 'अभी तक पैसे नहीं भेजे हैं।',
        en: 'I have not sent any money yet.',
      },
    ],
    confirmAnswer: YES,
    fallback: {
      pattern: 'digital_arrest',
      risk: 'high',
      alreadyPaid: false,
      amount: 50000,
      paymentMethod: null,
      callerClaim: 'CBI officer',
      summary:
        'Caller posing as a CBI officer on video call claimed an Aadhaar money-laundering case, demanded secrecy and ₹50,000.',
    },
  },
  {
    id: 'kyc_block',
    icon: '💬',
    title: { hinglish: 'KYC block SMS', hi: 'KYC ब्लॉक SMS', en: 'KYC block SMS' },
    blurb: {
      hinglish: '"Aaj account band ho jayega" wala link',
      hi: '"आज खाता बंद हो जाएगा" वाला लिंक',
      en: '"Your account will be blocked today" link',
    },
    transcript: {
      hinglish:
        'Bank ke naam se SMS aaya ki KYC update nahi kiya toh account aaj band ho jayega. Saath mein ek link bheja hai.',
      hi: 'बैंक के नाम से SMS आया कि KYC अपडेट नहीं किया तो खाता आज बंद हो जाएगा। साथ में एक लिंक भेजा है।',
      en: "I got an SMS in my bank's name saying my account will be blocked today if I don't update KYC. It has a link.",
    },
    followUpAnswers: [
      {
        hinglish: 'Link abhi tak nahi khola.',
        hi: 'लिंक अभी तक नहीं खोला।',
        en: 'I have not opened the link yet.',
      },
    ],
    confirmAnswer: YES,
    fallback: {
      pattern: 'kyc_block',
      risk: 'high',
      alreadyPaid: false,
      amount: null,
      paymentMethod: null,
      callerClaim: 'Bank (SMS)',
      summary:
        'SMS claiming to be from the bank threatened an account block today and sent a KYC update link.',
    },
  },
  {
    id: 'genuine_bank',
    icon: '🏦',
    title: { hinglish: 'Asli bank visit', hi: 'असली बैंक विज़िट', en: 'Real bank visit' },
    blurb: {
      hinglish: 'Khud branch gaye, kisi ne kuch nahi maanga',
      hi: 'ख़ुद शाखा गए, किसी ने कुछ नहीं मांगा',
      en: 'Went to the branch yourself, nothing asked',
    },
    transcript: {
      hinglish:
        'Main khud bank branch gayi thi passbook update karwane. Manager ne kaha kal aakar form le jaiye. Kisi ne kuch nahi maanga.',
      hi: 'मैं ख़ुद बैंक शाखा गई थी पासबुक अपडेट करवाने। मैनेजर ने कहा कल आकर फ़ॉर्म ले जाइए। किसी ने कुछ नहीं मांगा।',
      en: 'I went to my bank branch myself to update my passbook. The manager said to come back tomorrow for a form. Nobody asked me for anything.',
    },
    followUpAnswers: [
      {
        hinglish: 'Main khud gayi thi, kisi ka phone nahi aaya.',
        hi: 'मैं ख़ुद गई थी, किसी का फ़ोन नहीं आया।',
        en: 'I went there myself, nobody called me.',
      },
    ],
    confirmAnswer: YES,
    fallback: {
      pattern: 'likely_genuine',
      risk: 'low',
      alreadyPaid: false,
      amount: null,
      paymentMethod: null,
      callerClaim: null,
      summary: 'User visited their own bank branch in person; no money, OTP or link was requested.',
    },
  },
  {
    id: 'already_paid',
    icon: '💸',
    title: { hinglish: 'Paise bhej diye', hi: 'पैसे भेज दिए', en: 'Money already sent' },
    blurb: {
      hinglish: '"Bete ka accident" call, paise chale gaye',
      hi: '"बेटे का एक्सीडेंट" कॉल, पैसे चले गए',
      en: '"Your son had an accident" call, money sent',
    },
    transcript: {
      hinglish:
        'Naye number se call aaya ki bete ka accident ho gaya, turant paise bhejo. Maine PhonePe se ₹20,000 bhej diye.',
      hi: 'नए नंबर से कॉल आया कि बेटे का एक्सीडेंट हो गया, तुरंत पैसे भेजो। मैंने PhonePe से ₹20,000 भेज दिए।',
      en: 'Someone called from a new number saying my son had an accident and to send money immediately. I sent ₹20,000 on PhonePe.',
    },
    followUpAnswers: [
      {
        hinglish: 'Bete se baat nahi hui, unka phone band tha.',
        hi: 'बेटे से बात नहीं हुई, उनका फ़ोन बंद था।',
        en: 'I could not reach my son, his phone was off.',
      },
    ],
    confirmAnswer: YES,
    fallback: {
      pattern: 'family_emergency',
      risk: 'high',
      alreadyPaid: true,
      amount: 20000,
      paymentMethod: 'UPI (PhonePe)',
      callerClaim: "Someone about the user's son",
      summary:
        "Caller from a new number claimed the user's son had an accident; user sent ₹20,000 via PhonePe.",
    },
  },
];

export function getScenario(id: DemoScenarioId): DemoScenario {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error('Unknown scenario');
  return s;
}

/** Stored per-scenario verdict, used when the LLM or the network is unavailable (FR-82). */
export function getScenarioFallback(
  id: DemoScenarioId,
  lang: AppLanguage,
  turns: Turn[],
  now: Date,
): VerdictResponse {
  const f = getScenario(id).fallback;
  const t = templateVerdict(f.risk, f.pattern, lang);
  return finalizeVerdict(
    {
      ...f,
      verdictText: t.say,
      ttsText: t.tts,
      oneAction: t.oneAction,
      callerContact: null,
      confidence: 0.9,
    },
    { language: lang, turns, now, ruleHits: [], source: 'demo_fallback' },
  );
}
