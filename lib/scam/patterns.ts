import type { PatternId, Risk } from '@/lib/schemas/common';
import type { Tri } from '@/lib/i18n/prompts';

export interface PatternInfo {
  label: Tri;
  keyLine: Tri;
  action: Tri;
  defaultRisk: Risk;
}

const DIGITAL_ARREST_KEY: Tri = {
  hinglish: 'Police kabhi video call par arrest nahi karti, aur paise nahi maangti.',
  hi: 'पुलिस कभी वीडियो कॉल पर गिरफ़्तार नहीं करती, और पैसे नहीं मांगती।',
  en: 'Police never arrest anyone on a video call, and never ask for money.',
};
const HANG_UP: Tri = {
  hinglish: 'Phone kaat dijiye, paise mat bhejiye',
  hi: 'फ़ोन काट दीजिए, पैसे मत भेजिए',
  en: 'Hang up and do not send money',
};

/** Scam pattern library (SCAM_ENGINE §1). Isomorphic: labels and templates only. */
export const PATTERNS: Record<PatternId, PatternInfo> = {
  digital_arrest: {
    label: { hinglish: 'Digital arrest dhokha', hi: 'डिजिटल अरेस्ट धोखा', en: 'Fake police / digital arrest' },
    keyLine: DIGITAL_ARREST_KEY,
    action: HANG_UP,
    defaultRisk: 'high',
  },
  kyc_block: {
    label: { hinglish: 'KYC block dhokha', hi: 'KYC ब्लॉक धोखा', en: 'KYC / account block scam' },
    keyLine: {
      hinglish: 'Bank kabhi phone ya link par KYC update nahi karwata.',
      hi: 'बैंक कभी फ़ोन या लिंक पर KYC अपडेट नहीं करवाता।',
      en: 'Banks never do KYC over a phone call or a link.',
    },
    action: {
      hinglish: 'Link mat kholiye, bank branch jaiye',
      hi: 'लिंक मत खोलिए, बैंक शाखा जाइए',
      en: 'Do not open the link, visit your bank branch',
    },
    defaultRisk: 'high',
  },
  electricity_cut: {
    label: { hinglish: 'Bijli cut dhokha', hi: 'बिजली कटने का धोखा', en: 'Fake electricity cut' },
    keyLine: {
      hinglish: 'Bijli vibhag aise personal number se call karke paise nahi maangta.',
      hi: 'बिजली विभाग ऐसे निजी नंबर से कॉल करके पैसे नहीं मांगता।',
      en: 'The electricity board never calls from a personal number asking for money.',
    },
    action: {
      hinglish: 'Bill sirf official app ya office se bhariye',
      hi: 'बिल सिर्फ़ सरकारी ऐप या दफ़्तर से भरिए',
      en: 'Pay bills only on the official app or office',
    },
    defaultRisk: 'high',
  },
  lottery_prize: {
    label: { hinglish: 'Lottery inaam dhokha', hi: 'लॉटरी इनाम धोखा', en: 'Lottery / prize scam' },
    keyLine: {
      hinglish: 'Inaam jeetne ke liye kabhi pehle paise nahi dene padte.',
      hi: 'इनाम जीतने के लिए कभी पहले पैसे नहीं देने पड़ते।',
      en: 'You never have to pay first to receive a prize.',
    },
    action: { hinglish: 'Kuch mat bhejiye', hi: 'कुछ मत भेजिए', en: 'Do not send anything' },
    defaultRisk: 'high',
  },
  investment_tip: {
    label: { hinglish: 'Share tip dhokha', hi: 'शेयर टिप धोखा', en: 'Fake investment tip' },
    keyLine: {
      hinglish: 'Pakka munafa ka vaada hamesha dhokha hota hai.',
      hi: 'पक्के मुनाफ़े का वादा हमेशा धोखा होता है।',
      en: 'A promise of guaranteed returns is always a scam.',
    },
    action: {
      hinglish: 'Group chhodiye, paise mat lagaiye',
      hi: 'ग्रुप छोड़िए, पैसे मत लगाइए',
      en: 'Leave the group, do not invest',
    },
    defaultRisk: 'high',
  },
  family_emergency: {
    label: { hinglish: 'Parivaar emergency dhokha', hi: 'परिवार इमरजेंसी धोखा', en: 'Fake family emergency' },
    keyLine: {
      hinglish: 'Pehle apne bete ya beti ko unke purane number par khud call kijiye.',
      hi: 'पहले अपने बेटे या बेटी को उनके पुराने नंबर पर ख़ुद कॉल कीजिए।',
      en: 'First call your family member yourself on their known number.',
    },
    action: {
      hinglish: 'Khud family ko call kijiye',
      hi: 'ख़ुद परिवार को कॉल कीजिए',
      en: 'Call your family yourself',
    },
    defaultRisk: 'high',
  },
  otp_pin_request: {
    label: { hinglish: 'OTP PIN dhokha', hi: 'OTP पिन धोखा', en: 'OTP / PIN theft' },
    keyLine: {
      hinglish: 'OTP ya PIN kisi ko bhi batana khatarnak hai, bank wale ko bhi nahi.',
      hi: 'OTP या PIN किसी को भी बताना ख़तरनाक है, बैंक वाले को भी नहीं।',
      en: 'Never share an OTP or PIN with anyone, not even the bank.',
    },
    action: { hinglish: 'OTP kisi ko mat batayiye', hi: 'OTP किसी को मत बताइए', en: 'Do not share the OTP' },
    defaultRisk: 'high',
  },
  remote_access: {
    label: { hinglish: 'Screen share dhokha', hi: 'स्क्रीन शेयर धोखा', en: 'Screen-share app scam' },
    keyLine: {
      hinglish: 'Kisi ke kehne par screen share ya app install mat kijiye.',
      hi: 'किसी के कहने पर स्क्रीन शेयर या ऐप इंस्टॉल मत कीजिए।',
      en: 'Never install an app or share your screen because a caller asked.',
    },
    action: { hinglish: 'App mat daliye', hi: 'ऐप मत डालिए', en: 'Do not install the app' },
    defaultRisk: 'high',
  },
  courier_parcel: {
    label: { hinglish: 'Courier parcel dhokha', hi: 'कूरियर पार्सल धोखा', en: 'Fake courier / parcel' },
    keyLine: DIGITAL_ARREST_KEY,
    action: HANG_UP,
    defaultRisk: 'high',
  },
  job_task: {
    label: { hinglish: 'Task job dhokha', hi: 'टास्क नौकरी धोखा', en: 'Task / part-time job scam' },
    keyLine: {
      hinglish: 'Kaam ke badle pehle paise maangna dhokha hai.',
      hi: 'काम के बदले पहले पैसे मांगना धोखा है।',
      en: 'A job that asks you to pay first is a scam.',
    },
    action: {
      hinglish: 'Koi paise jama mat kijiye',
      hi: 'कोई पैसे जमा मत कीजिए',
      en: 'Do not deposit any money',
    },
    defaultRisk: 'high',
  },
  refund_cashback: {
    label: { hinglish: 'Refund QR dhokha', hi: 'रिफ़ंड QR धोखा', en: 'Refund / QR scam' },
    keyLine: {
      hinglish: 'Paise lene ke liye kabhi QR scan ya PIN nahi lagta.',
      hi: 'पैसे लेने के लिए कभी QR स्कैन या PIN नहीं लगता।',
      en: 'Receiving money never needs a QR scan or PIN.',
    },
    action: { hinglish: 'QR scan mat kijiye', hi: 'QR स्कैन मत कीजिए', en: 'Do not scan the QR code' },
    defaultRisk: 'high',
  },
  unknown: {
    label: { hinglish: 'Saaf nahi, saavdhaan rahiye', hi: 'साफ़ नहीं, सावधान रहिए', en: 'Unclear, be careful' },
    keyLine: {
      hinglish: 'Main pakka nahi keh sakta.',
      hi: 'मैं पक्का नहीं कह सकता।',
      en: "I can't be sure about this.",
    },
    action: {
      hinglish: 'Paise bhejne se pehle parivaar se baat kijiye',
      hi: 'पैसे भेजने से पहले परिवार से बात कीजिए',
      en: 'Talk to family before paying',
    },
    defaultRisk: 'medium',
  },
  likely_genuine: {
    label: { hinglish: 'Theek lagta hai', hi: 'ठीक लगता है', en: 'Probably safe' },
    keyLine: {
      hinglish: 'Isme paise, OTP ya link nahi maanga gaya.',
      hi: 'इसमें पैसे, OTP या लिंक नहीं मांगा गया।',
      en: 'No money, OTP or link was asked for.',
    },
    action: {
      hinglish: 'Phir bhi shak ho toh ruk jaiye',
      hi: 'फिर भी शक हो तो रुक जाइए',
      en: 'If still unsure, pause and ask',
    },
    defaultRisk: 'low',
  },
};

export function patternLabel(id: PatternId): Tri {
  return PATTERNS[id].label;
}
