import type { AppLanguage } from '@/lib/schemas/common';

/** Long-form copy for /privacy and /about (hi / hinglish / en). */

export interface Section {
  title: string;
  body: string;
}

export interface PageCopy {
  privacyTitle: string;
  privacyIntro: string;
  privacy: Section[];
  aboutEyebrow: string;
  aboutTitle: string;
  aboutLead: string;
  aboutCta: string;
  stats: { value: string; label: string }[];
  statsSource: string;
  stepsTitle: string;
  steps: Section[];
  safetyTitle: string;
  safety: Section[];
  closing: string;
}

const PROCESSORS =
  'Sarvam AI (speech, India), OpenAI-compatible LLM provider (text analysis), Supabase (storage, Mumbai), Vercel (hosting).';

const hinglish: PageCopy = {
  privacyTitle: 'Aapki privacy',
  privacyIntro: 'AskFirst dhokhe se bachane ke liye bana hai. Isliye hum aapka data kam se kam rakhte hain.',
  privacy: [
    {
      title: 'Awaaz',
      body: 'Aapki awaaz kabhi save nahi hoti. Sirf samajhne ke liye ek baar bheji jaati hai, phir mita di jaati hai.',
    },
    {
      title: 'Baatcheet',
      body: 'Aapki poori baat save nahi hoti. Sirf ek chhota saar (300 akshar tak) aur khatre ka level 90 din tak rakha jaata hai.',
    },
    {
      title: 'Parivaar',
      body: 'Parivaar ke naam aur number tabhi save hote hain jab aap khud jodte hain. Hum kabhi apne aap message nahi bhejte.',
    },
    { title: 'Kaun process karta hai', body: PROCESSORS },
    {
      title: 'Data mitana',
      body: 'Parivaar page par "Mera data mitayein" dabaiye. Sab kuch turant mit jaata hai.',
    },
    {
      title: 'Kabhi nahi poochenge',
      body: 'Hum kabhi OTP, PIN, CVV, password, bank account ya Aadhaar number nahi maangte.',
    },
  ],
  aboutEyebrow: 'India Runs on Voice',
  aboutTitle: 'Paise bhejne se pehle, bas pooch lijiye.',
  aboutLead:
    'AskFirst ek awaaz wala saathi hai. Ajeeb call ya message aaye, toh bas boliye. Kuch second mein saaf jawab, ek kaam, aur parivaar tak ek tap.',
  aboutCta: 'Abhi poochiye',
  stats: [
    { value: '₹22,495 cr', label: '2025 mein cyber fraud se nuksaan' },
    { value: '28.15 lakh', label: 'shikayatein ek saal mein' },
    { value: '~7,700', label: 'shikayatein har din' },
  ],
  statsSource: 'Source: I4C data (2025), as reported.',
  stepsTitle: 'Teen kadam',
  steps: [
    {
      title: '1. Boliye',
      body: 'Bade button ko dabaiye aur apni bhasha mein batayiye kya hua. Hindi, Hinglish ya English.',
    },
    {
      title: '2. Suniye',
      body: 'AskFirst samajhkar ek-do sawaal poochta hai, phir aapki baat dohrakar pakka karta hai.',
    },
    {
      title: '3. Bachiye',
      body: 'Saaf faisla, ek kaam, parivaar ko ek tap mein alert, aur zaroorat ho toh 1930 par seedha call.',
    },
  ],
  safetyTitle: 'Suraksha pehle',
  safety: [
    {
      title: 'Niyam sirf khatra badhate hain',
      body: 'AI ke saath ek pakka niyam-engine chalta hai. Dhokha kabhi "theek" nahi kaha ja sakta.',
    },
    {
      title: 'Har jawab mein 1930',
      body: 'Har faisle ke ant mein National Cyber Crime Helpline 1930 ki yaad.',
    },
    {
      title: 'Awaaz save nahi',
      body: 'Koi recording nahi, koi poori baatcheet nahi. Sirf zaroori jaankari.',
    },
  ],
  closing: 'Pehle poocho, phir paisa bhejo.',
};

const hi: PageCopy = {
  privacyTitle: 'आपकी प्राइवेसी',
  privacyIntro: 'AskFirst धोखे से बचाने के लिए बना है। इसलिए हम आपका डेटा कम से कम रखते हैं।',
  privacy: [
    {
      title: 'आवाज़',
      body: 'आपकी आवाज़ कभी सेव नहीं होती। सिर्फ़ समझने के लिए एक बार भेजी जाती है, फिर मिटा दी जाती है।',
    },
    {
      title: 'बातचीत',
      body: 'आपकी पूरी बात सेव नहीं होती। सिर्फ़ एक छोटा सार (300 अक्षर तक) और ख़तरे का स्तर 90 दिन तक रखा जाता है।',
    },
    { title: 'परिवार', body: 'परिवार के नाम और नंबर तभी सेव होते हैं जब आप ख़ुद जोड़ते हैं। हम कभी अपने आप मैसेज नहीं भेजते।' },
    { title: 'कौन प्रोसेस करता है', body: PROCESSORS },
    { title: 'डेटा मिटाना', body: 'परिवार पेज पर "मेरा डेटा मिटाएं" दबाइए। सब कुछ तुरंत मिट जाता है।' },
    { title: 'कभी नहीं पूछेंगे', body: 'हम कभी OTP, PIN, CVV, पासवर्ड, बैंक खाता या आधार नंबर नहीं मांगते।' },
  ],
  aboutEyebrow: 'India Runs on Voice',
  aboutTitle: 'पैसे भेजने से पहले, बस पूछ लीजिए।',
  aboutLead:
    'AskFirst एक आवाज़ वाला साथी है। अजीब कॉल या मैसेज आए, तो बस बोलिए। कुछ सेकंड में साफ़ जवाब, एक काम, और परिवार तक एक टैप।',
  aboutCta: 'अभी पूछिए',
  stats: [
    { value: '₹22,495 करोड़', label: '2025 में साइबर धोखे से नुक़सान' },
    { value: '28.15 लाख', label: 'शिकायतें एक साल में' },
    { value: '~7,700', label: 'शिकायतें हर दिन' },
  ],
  statsSource: 'Source: I4C data (2025), as reported.',
  stepsTitle: 'तीन क़दम',
  steps: [
    { title: '1. बोलिए', body: 'बड़े बटन को दबाइए और अपनी भाषा में बताइए क्या हुआ।' },
    { title: '2. सुनिए', body: 'AskFirst समझकर एक-दो सवाल पूछता है, फिर आपकी बात दोहराकर पक्का करता है।' },
    { title: '3. बचिए', body: 'साफ़ फ़ैसला, एक काम, परिवार को एक टैप में अलर्ट, और ज़रूरत हो तो 1930 पर सीधा कॉल।' },
  ],
  safetyTitle: 'सुरक्षा पहले',
  safety: [
    {
      title: 'नियम सिर्फ़ ख़तरा बढ़ाते हैं',
      body: 'AI के साथ एक पक्का नियम-इंजन चलता है। धोखा कभी "ठीक" नहीं कहा जा सकता।',
    },
    { title: 'हर जवाब में 1930', body: 'हर फ़ैसले के अंत में नेशनल साइबर क्राइम हेल्पलाइन 1930 की याद।' },
    { title: 'आवाज़ सेव नहीं', body: 'कोई रिकॉर्डिंग नहीं, कोई पूरी बातचीत नहीं। सिर्फ़ ज़रूरी जानकारी।' },
  ],
  closing: 'पहले पूछो, फिर पैसा भेजो।',
};

const en: PageCopy = {
  privacyTitle: 'Your privacy',
  privacyIntro: 'AskFirst exists to protect you from fraud, so it keeps as little of your data as possible.',
  privacy: [
    { title: 'Voice', body: 'Your voice is never stored. It is sent once to be understood, then discarded.' },
    {
      title: 'Conversation',
      body: 'Full conversations are never stored. Only a short summary (up to 300 characters) and the risk level are kept for 90 days.',
    },
    {
      title: 'Family',
      body: 'Family names and numbers are saved only when you add them. We never send messages automatically.',
    },
    { title: 'Who processes data', body: PROCESSORS },
    {
      title: 'Deleting data',
      body: 'Tap "Delete my data" on the Family page. Everything is deleted immediately.',
    },
    {
      title: 'We never ask',
      body: 'We will never ask for your OTP, PIN, CVV, password, bank account or Aadhaar number.',
    },
  ],
  aboutEyebrow: 'India Runs on Voice',
  aboutTitle: 'Before you send money, just ask.',
  aboutLead:
    'AskFirst is a voice companion. When a call or message feels strange, just speak. In seconds you get a clear answer, one action, and your family one tap away.',
  aboutCta: 'Ask now',
  stats: [
    { value: '₹22,495 cr', label: 'lost to cyber fraud in 2025' },
    { value: '28.15 lakh', label: 'complaints in a year' },
    { value: '~7,700', label: 'complaints every day' },
  ],
  statsSource: 'Source: I4C data (2025), as reported.',
  stepsTitle: 'Three steps',
  steps: [
    { title: '1. Speak', body: 'Tap the big button and say what happened, in Hindi, Hinglish or English.' },
    {
      title: '2. Listen',
      body: 'AskFirst asks a question or two, then reads back the key facts to confirm.',
    },
    {
      title: '3. Stay safe',
      body: 'A clear verdict, one action, a one-tap family alert, and a direct call to 1930 if needed.',
    },
  ],
  safetyTitle: 'Safety first',
  safety: [
    {
      title: 'Rules only raise risk',
      body: 'A deterministic rule engine runs beside the AI. A scam can never be marked safe.',
    },
    {
      title: '1930 in every answer',
      body: 'Every verdict ends with the National Cyber Crime Helpline, 1930.',
    },
    { title: 'No recordings', body: 'No audio and no full transcripts are stored. Only what is necessary.' },
  ],
  closing: 'Ask first, then pay.',
};

const ALL: Record<AppLanguage, PageCopy> = { hinglish, hi, en };

export function pageCopy(lang: AppLanguage): PageCopy {
  return ALL[lang];
}
