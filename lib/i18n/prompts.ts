import type { AppLanguage } from '@/lib/schemas/common';

/** A string in all three app languages. `hi` is Devanagari and doubles as the Hindi TTS text. */
export type Tri = Record<AppLanguage, string>;

export type FixedPromptKey =
  'greeting' | 'not_heard' | 'network_slow' | 'correction' | 'unsure_default' | 'paid_urgent' | 'long_story';

/** Fixed spoken prompts (VOICE_PIPELINE §7). Pre-cached by the TTS layer. */
export const FIXED_PROMPTS: Record<FixedPromptKey, Tri> = {
  greeting: {
    hinglish: 'Namaste. Agar koi call ya message ajeeb lage, button dabakar mujhe bataiye.',
    hi: 'नमस्ते। अगर कोई कॉल या मैसेज अजीब लगे, बटन दबाकर मुझे बताइए।',
    en: 'Hello. If a call or message feels strange, press the button and tell me.',
  },
  not_heard: {
    hinglish: 'Mujhe theek se sunai nahi diya. Phone ke paas aakar dobara boliye.',
    hi: 'मुझे ठीक से सुनाई नहीं दिया। फ़ोन के पास आकर दोबारा बोलिए।',
    en: "I couldn't hear you clearly. Please come closer to the phone and speak again.",
  },
  network_slow: {
    hinglish: 'Network thoda dheema hai. Ek baar dobara boliye.',
    hi: 'नेटवर्क थोड़ा धीमा है। एक बार दोबारा बोलिए।',
    en: 'The network is a little slow. Please say it once more.',
  },
  correction: {
    hinglish: 'Kaunsi baat galat hai? Sirf woh dobara boliye.',
    hi: 'कौन सी बात ग़लत है? सिर्फ़ वह दोबारा बोलिए।',
    en: 'Which part is wrong? Please say only that part again.',
  },
  unsure_default: {
    hinglish: 'Main pakka nahi keh sakta. Paise bhejne se pehle parivaar se baat kijiye.',
    hi: 'मैं पक्का नहीं कह सकता। पैसे भेजने से पहले परिवार से बात कीजिए।',
    en: "I can't be sure about this. Talk to your family before sending any money.",
  },
  paid_urgent: {
    hinglish:
      'Ghabraiye mat. Abhi turant 1930 par call kijiye. Jitni jaldi call karenge, paise rukne ki ummeed utni zyada hai.',
    hi: 'घबराइए मत। अभी तुरंत 1930 पर कॉल कीजिए। जितनी जल्दी कॉल करेंगे, पैसे रुकने की उम्मीद उतनी ज़्यादा है।',
    en: "Don't panic. Call 1930 right now. The sooner you call, the better the chance of stopping the money.",
  },
  long_story: {
    hinglish: 'Baaki baat agli baar boliye.',
    hi: 'बाक़ी बात अगली बार बोलिए।',
    en: 'Please tell me the rest in the next turn.',
  },
};

/** The line every verdict ends with, exactly once (FR-52). */
export const LINE_1930: Tri = {
  hinglish: 'Shak ho toh 1930 par call karein.',
  hi: 'शक हो तो 1930 पर कॉल करें।',
  en: 'If in doubt, call 1930.',
};

/** Added after a high-risk verdict when the user has not paid (UI_UX_SPEC §3). */
export const PRAISE: Tri = {
  hinglish: 'Aapne pehle poocha, bahut achha kiya.',
  hi: 'आपने पहले पूछा, बहुत अच्छा किया।',
  en: 'You asked first. That was very wise.',
};

export const CONFIRM_SUFFIX: Tri = { hinglish: 'Sahi hai?', hi: 'सही है?', en: 'Is that right?' };

/** Safe replacement when a generated question would ask for sensitive data. */
export const SAFE_FOLLOW_UP: Tri = {
  hinglish: 'Unhone aapse kya karne ko kaha?',
  hi: 'उन्होंने आपसे क्या करने को कहा?',
  en: 'What did they ask you to do?',
};

export const GENERIC_READBACK: Tri = {
  hinglish: 'Maine aapki baat samajh li hai. Sahi hai?',
  hi: 'मैंने आपकी बात समझ ली है। सही है?',
  en: 'I have understood what you told me. Is that right?',
};

export const READBACK = {
  intro: { hinglish: 'Aapne bataya ki', hi: 'आपने बताया कि', en: 'You said' } satisfies Tri,
  unknownCaller: {
    hinglish: 'ek anjaan vyakti',
    hi: 'एक अनजान व्यक्ति',
    en: 'an unknown person',
  } satisfies Tri,
  askedFor: { hinglish: 'ne {amount} maange', hi: 'ने {amount} मांगे', en: 'asked for {amount}' } satisfies Tri,
  contacted: { hinglish: 'ne aapse sampark kiya', hi: 'ने आपसे संपर्क किया', en: 'contacted you' } satisfies Tri,
};

export const RISK_INTRO: Record<'high' | 'medium' | 'low', Tri> = {
  high: {
    hinglish: 'Yeh {label} lagta hai.',
    hi: 'यह {label} लगता है।',
    en: 'This looks like a scam: {label}.',
  },
  medium: { hinglish: 'Yeh shak wali baat hai.', hi: 'यह शक वाली बात है।', en: 'This looks suspicious.' },
  low: { hinglish: 'Yeh theek lagta hai.', hi: 'यह ठीक लगता है।', en: 'This looks okay.' },
};

export const SCAM_SIGNS: Tri = {
  hinglish: 'Isme dhokhe ke saaf nishaan hain.',
  hi: 'इसमें धोखे के साफ़ निशान हैं।',
  en: 'This has clear signs of a scam.',
};

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** TTS language form: Hindi voices read Devanagari best, so hinglish speaks the `hi` text. */
export function ttsForm(t: Tri, lang: AppLanguage): string {
  return lang === 'en' ? t.en : t.hi;
}
