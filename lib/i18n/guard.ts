import type { AppLanguage } from '@/lib/schemas/common';

/** Copy for the Protection screen (Android app: SMS and call guard). */
export interface GuardCopy {
  nav: string;
  title: string;
  sub: string;
  onlyAndroid: string;
  callNote: string;
  on: string;
  off: string;
  items: {
    sms: { title: string; body: string; action: string };
    calls: { title: string; body: string; action: string };
    overlay: { title: string; body: string; action: string };
    notifications: { title: string; body: string; action: string };
    contacts: { title: string; body: string; action: string };
  };
  notSupported: string;
  scanTitle: string;
  scanButton: string;
  scanning: string;
  scanResult: string;
  noneFound: string;
  alertsTitle: string;
  noAlerts: string;
  clear: string;
  level: { high: string; medium: string; none: string };
  from: { sms: string; call: string };
  check: string;
  checkPrefix: string;
  privacy: string;
  reasons: Record<string, string>;
}

const hinglish: GuardCopy = {
  nav: 'Suraksha',
  title: 'Phone suraksha',
  sub: 'Sentinel aapke naye messages aur anjaan calls par nazar rakhta hai, aur dhokha dikhte hi chetavani deta hai.',
  onlyAndroid:
    'Yeh suvidha Sentinel ke Android app mein hai. iPhone aur website par koi bhi app messages ya calls nahi padh sakta.',
  callNote:
    'Dhyaan dein: koi bhi app phone call ki awaaz nahi sun sakta. Sentinel anjaan call aate hi chetavani deta hai; call ke baad bolkar poochiye.',
  on: 'Chalu',
  off: 'Band',
  items: {
    sms: {
      title: 'Message jaanch',
      body: 'Naye SMS mein OTP, paise ya link ka dhokha dikhe toh turant chetavani.',
      action: 'Ijaazat dein',
    },
    calls: {
      title: 'Call chetavani',
      body: 'Anjaan number se call aaye toh chetavani. Call na roki jaati hai, na suni jaati hai.',
      action: 'Chalu karein',
    },
    overlay: {
      title: 'Call screen par chetavani',
      body: 'Call aate samay screen ke upar Sentinel ka chetavani card dikhane ke liye.',
      action: 'Settings kholein',
    },
    notifications: {
      title: 'Notification',
      body: 'Chetavani bhejne ke liye zaroori.',
      action: 'Ijaazat dein',
    },
    contacts: {
      title: 'Contacts',
      body: 'Jaan-pehchaan wale logon ki call par chetavani na aaye.',
      action: 'Ijaazat dein',
    },
  },
  notSupported: 'Is phone par nahi chalta (Android 10 ya naya chahiye).',
  scanTitle: 'Pichhle 30 din ke messages jaanchiye',
  scanButton: 'Abhi jaanchein',
  scanning: 'Jaanch ho rahi hai…',
  scanResult: '{scanned} messages jaanche, {flagged} par shak.',
  noneFound: 'Koi dhokhe wala message nahi mila.',
  alertsTitle: 'Haal ki chetavaniyan',
  noAlerts: 'Abhi koi chetavani nahi.',
  clear: 'Saaf karein',
  level: { high: 'Dhokha', medium: 'Shak', none: 'Anjaan' },
  from: { sms: 'SMS', call: 'Call' },
  check: 'Sentinel se poochiye',
  checkPrefix: 'Mujhe yeh message aaya: ',
  privacy:
    'Messages is phone se bahar nahi jaate. Sirf "Sentinel se poochiye" dabane par woh ek message jaanch ke liye bheja jaata hai.',
  reasons: {
    otp_ask: 'OTP maanga',
    pin_ask: 'PIN / CVV maanga',
    remote_app: 'Screen share app',
    arrest_threat: 'Giraftari ki dhamki',
    apk_link: 'Anjaan app (APK)',
    account_block: 'Khata band ki dhamki',
    kyc: 'KYC update',
    lottery: 'Lottery / inaam',
    refund: 'Refund / cashback',
    job_task: 'Task wali naukri',
    investment: 'Paisa double',
    electricity: 'Bijli kaatne ki dhamki',
    money_ask: 'Paise maange',
    courier: 'Parcel / customs',
    link: 'Link',
    urgency: 'Jaldi karne ka dabav',
    personal_number_bank: 'Bank ke naam par personal number',
    unknown_caller: 'Anjaan number',
    international: 'Videshi number',
    telemarketer: '140 marketing number',
    hidden: 'Chhupa number',
    spoofed: 'Nakli number',
  },
};

const hi: GuardCopy = {
  nav: 'सुरक्षा',
  title: 'फ़ोन सुरक्षा',
  sub: 'Sentinel आपके नए मैसेज और अनजान कॉल पर नज़र रखता है, और धोखा दिखते ही चेतावनी देता है।',
  onlyAndroid: 'यह सुविधा Sentinel के Android ऐप में है। iPhone और वेबसाइट पर कोई भी ऐप मैसेज या कॉल नहीं पढ़ सकता।',
  callNote:
    'ध्यान दें: कोई भी ऐप फ़ोन कॉल की आवाज़ नहीं सुन सकता। Sentinel अनजान कॉल आते ही चेतावनी देता है; कॉल के बाद बोलकर पूछिए।',
  on: 'चालू',
  off: 'बंद',
  items: {
    sms: {
      title: 'मैसेज जांच',
      body: 'नए SMS में OTP, पैसे या लिंक का धोखा दिखे तो तुरंत चेतावनी।',
      action: 'इजाज़त दें',
    },
    calls: {
      title: 'कॉल चेतावनी',
      body: 'अनजान नंबर से कॉल आए तो चेतावनी। कॉल न रोकी जाती है, न सुनी जाती है।',
      action: 'चालू करें',
    },
    overlay: {
      title: 'कॉल स्क्रीन पर चेतावनी',
      body: 'कॉल आते समय स्क्रीन के ऊपर Sentinel का चेतावनी कार्ड दिखाने के लिए।',
      action: 'सेटिंग खोलें',
    },
    notifications: { title: 'नोटिफ़िकेशन', body: 'चेतावनी भेजने के लिए ज़रूरी।', action: 'इजाज़त दें' },
    contacts: { title: 'कॉन्टैक्ट', body: 'जान-पहचान वालों की कॉल पर चेतावनी न आए।', action: 'इजाज़त दें' },
  },
  notSupported: 'इस फ़ोन पर नहीं चलता (Android 10 या नया चाहिए)।',
  scanTitle: 'पिछले 30 दिन के मैसेज जांचिए',
  scanButton: 'अभी जांचें',
  scanning: 'जांच हो रही है…',
  scanResult: '{scanned} मैसेज जांचे, {flagged} पर शक।',
  noneFound: 'कोई धोखे वाला मैसेज नहीं मिला।',
  alertsTitle: 'हाल की चेतावनियां',
  noAlerts: 'अभी कोई चेतावनी नहीं।',
  clear: 'साफ़ करें',
  level: { high: 'धोखा', medium: 'शक', none: 'अनजान' },
  from: { sms: 'SMS', call: 'कॉल' },
  check: 'Sentinel से पूछिए',
  checkPrefix: 'मुझे यह मैसेज आया: ',
  privacy: 'मैसेज इस फ़ोन से बाहर नहीं जाते। सिर्फ़ "Sentinel से पूछिए" दबाने पर वह एक मैसेज जांच के लिए भेजा जाता है।',
  reasons: {
    otp_ask: 'OTP मांगा',
    pin_ask: 'PIN / CVV मांगा',
    remote_app: 'स्क्रीन शेयर ऐप',
    arrest_threat: 'गिरफ़्तारी की धमकी',
    apk_link: 'अनजान ऐप (APK)',
    account_block: 'खाता बंद की धमकी',
    kyc: 'KYC अपडेट',
    lottery: 'लॉटरी / इनाम',
    refund: 'रिफ़ंड / कैशबैक',
    job_task: 'टास्क वाली नौकरी',
    investment: 'पैसा डबल',
    electricity: 'बिजली काटने की धमकी',
    money_ask: 'पैसे मांगे',
    courier: 'पार्सल / कस्टम',
    link: 'लिंक',
    urgency: 'जल्दी का दबाव',
    personal_number_bank: 'बैंक के नाम पर निजी नंबर',
    unknown_caller: 'अनजान नंबर',
    international: 'विदेशी नंबर',
    telemarketer: '140 मार्केटिंग नंबर',
    hidden: 'छिपा नंबर',
    spoofed: 'नकली नंबर',
  },
};

const en: GuardCopy = {
  nav: 'Protection',
  title: 'Phone protection',
  sub: 'Sentinel watches new messages and unknown calls, and warns you the moment something looks like a scam.',
  onlyAndroid:
    'This works in the Sentinel Android app. On iPhone and on the website, no app is allowed to read messages or calls.',
  callNote:
    'Note: no app can hear the audio of a phone call. Sentinel warns you when an unknown number calls; after the call, just tell Sentinel what was said.',
  on: 'On',
  off: 'Off',
  items: {
    sms: {
      title: 'Message check',
      body: 'Instant warning when a new SMS asks for an OTP, money or has a scam link.',
      action: 'Allow',
    },
    calls: {
      title: 'Call warning',
      body: 'A warning when an unknown number calls. Calls are never blocked or listened to.',
      action: 'Turn on',
    },
    overlay: {
      title: 'Warning on the call screen',
      body: 'Shows Sentinel’s warning card on top of the incoming call screen.',
      action: 'Open settings',
    },
    notifications: { title: 'Notifications', body: 'Needed to send you warnings.', action: 'Allow' },
    contacts: {
      title: 'Contacts',
      body: 'So calls from people you know never trigger a warning.',
      action: 'Allow',
    },
  },
  notSupported: 'Not available on this phone (needs Android 10 or newer).',
  scanTitle: 'Check the last 30 days of messages',
  scanButton: 'Check now',
  scanning: 'Checking…',
  scanResult: 'Checked {scanned} messages, {flagged} look suspicious.',
  noneFound: 'No scam messages found.',
  alertsTitle: 'Recent warnings',
  noAlerts: 'No warnings yet.',
  clear: 'Clear',
  level: { high: 'Scam', medium: 'Suspicious', none: 'Unknown' },
  from: { sms: 'SMS', call: 'Call' },
  check: 'Ask Sentinel',
  checkPrefix: 'I got this message: ',
  privacy:
    'Messages never leave this phone. Only when you tap "Ask Sentinel" is that one message sent for a check.',
  reasons: {
    otp_ask: 'Asks for OTP',
    pin_ask: 'Asks for PIN / CVV',
    remote_app: 'Screen-sharing app',
    arrest_threat: 'Arrest threat',
    apk_link: 'Unknown app (APK)',
    account_block: 'Account block threat',
    kyc: 'KYC update',
    lottery: 'Lottery / prize',
    refund: 'Refund / cashback',
    job_task: 'Task-based job',
    investment: 'Money doubling',
    electricity: 'Power cut threat',
    money_ask: 'Asks for money',
    courier: 'Parcel / customs',
    link: 'Link',
    urgency: 'Pressure to hurry',
    personal_number_bank: 'Personal number posing as bank',
    unknown_caller: 'Unknown number',
    international: 'International number',
    telemarketer: '140 marketing number',
    hidden: 'Hidden number',
    spoofed: 'Spoofed number',
  },
};

const ALL: Record<AppLanguage, GuardCopy> = { hinglish, hi, en };

export function guardCopy(lang: AppLanguage): GuardCopy {
  return ALL[lang];
}
