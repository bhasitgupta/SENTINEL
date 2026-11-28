import type { PatternId, Risk } from '@/lib/schemas/common';
import { normalize } from './normalize';

export interface RuleHit {
  id: string;
  pattern: PatternId;
  weight: 1 | 2 | 3;
  matched: string;
}
export interface RuleResult {
  hits: RuleHit[];
  risk: Risk | null;
  topPattern: PatternId | null;
}

interface Rule {
  id: string;
  pattern: PatternId;
  weight: 1 | 2 | 3;
  /** All regexes must match (AND). */
  re: RegExp[];
}

const AUTH = '(?:police|cbi|customs|narcotics|ncb|crime branch|cyber cell|rbi|court|giraftar|arrest)';
const PAY = '(?:paise|paisa|payment|transfer|rupaye|rupees|verify|verification|fine|jurmana)';

/** Deterministic red flags (SCAM_ENGINE §2). Rules can only ever RAISE risk. */
const RULES: Rule[] = [
  // ---- weight 3: any one of these alone is high risk ----
  { id: 'otp', pattern: 'otp_pin_request', weight: 3, re: [/\b(?:otp|o t p)\b/] },
  {
    id: 'pin_request',
    pattern: 'otp_pin_request',
    weight: 3,
    re: [
      /\bupi pin\b|\bm ?pin\b|\bpin (?:batao|bataiye|bataye|bata do|daalo|dalo|daaliye|daliye|share|enter|number)\b/,
    ],
  },
  { id: 'cvv', pattern: 'otp_pin_request', weight: 3, re: [/\bcvv\b/] },
  {
    id: 'remote_app',
    pattern: 'remote_access',
    weight: 3,
    re: [/any ?desk|team ?viewer|quick ?support|rust ?desk|screen ?shar(?:e|ing)/],
  },
  { id: 'digital_arrest', pattern: 'digital_arrest', weight: 3, re: [/digital arrest/] },
  {
    id: 'video_call_police',
    pattern: 'digital_arrest',
    weight: 3,
    re: [new RegExp(`video call.{0,60}\\b${AUTH}|\\b${AUTH}\\b.{0,60}video call`)],
  },
  {
    id: 'authority_payment',
    pattern: 'digital_arrest',
    weight: 3,
    re: [new RegExp(`\\b(?:cbi|police|customs|narcotics|ncb|ed|crime branch|rbi)\\b.{0,80}\\b${PAY}`)],
  },
  {
    id: 'secrecy',
    pattern: 'unknown',
    weight: 3,
    re: [
      /kisi ko (?:mat|na|nahi|nahin) (?:batana|batao|bataiye|bataye|bataen)|don'?t tell anyone|do not tell anyone|tell no one|keep (?:it|this) secret/,
    ],
  },
  {
    id: 'guaranteed_returns',
    pattern: 'investment_tip',
    weight: 3,
    re: [
      /guaranteed|guarantee return|double (?:paisa|paise|return|money)|paisa double|paise double|pakka munafa|fixed return/,
    ],
  },
  {
    id: 'prize_fee',
    pattern: 'lottery_prize',
    weight: 3,
    re: [/(?:lottery|inaam|kbc|prize|lucky draw|jeet).{0,80}\b(?:fee|tax|charge|paise|processing|gst)\b/],
  },
  {
    id: 'qr_receive',
    pattern: 'refund_cashback',
    weight: 3,
    re: [
      /(?:qr|scan).{0,60}(?:receive|refund|cashback|paise milenge|paise aayenge|money)|(?:receive|refund|cashback).{0,60}\b(?:qr|scan)/,
    ],
  },
  {
    id: 'task_deposit',
    pattern: 'job_task',
    weight: 3,
    re: [/(?:task|like|review|rating|part ?time).{0,60}\b(?:deposit|jama|pehle paise|recharge|unlock)\b/],
  },

  // ---- weight 2: two or more = high, one = medium ----
  { id: 'kyc', pattern: 'kyc_block', weight: 2, re: [/\b(?:re ?)?kyc\b/] },
  {
    id: 'block_threat',
    pattern: 'kyc_block',
    weight: 2,
    re: [/\bblock(?:ed)?\b|band ho ja(?:a)?yega|band kar (?:denge|diya jayega)|suspend|deactivat|freeze/],
  },
  {
    id: 'urgency',
    pattern: 'unknown',
    weight: 2,
    re: [
      /aaj raat|tonight|\bturant\b|abhi ke abhi|\burgent|jaldi karo|immediately|right now|within (?:\d+|one|two|24) (?:hour|minute)/,
    ],
  },
  {
    id: 'electricity',
    pattern: 'electricity_cut',
    weight: 2,
    re: [/bijli|electricity|light (?:cut|kat)|power cut/],
  },
  {
    id: 'link_app',
    pattern: 'kyc_block',
    weight: 2,
    re: [/\blink\b|\bapk\b|app download|download (?:karo|kare|karein|karne|kijiye|the app)|\binstall\b/],
  },
  { id: 'id_document', pattern: 'unknown', weight: 2, re: [/aadhaar|aadhar|adhar|pan card/] },
  { id: 'parcel', pattern: 'courier_parcel', weight: 2, re: [/parcel|courier|fedex|\bdhl\b/] },
  {
    id: 'relative_trouble',
    pattern: 'family_emergency',
    weight: 2,
    re: [
      /accident|hospital|giraftar|arrest|\bjail\b|police station|thane/,
      /\b(?:beta|bete|son|beti|daughter|pota|poti|grandson|granddaughter|bhai|pati)\b/,
    ],
  },
  {
    id: 'new_number',
    pattern: 'family_emergency',
    weight: 2,
    re: [/naya number|naye number|new number|dusre number|doosre number|unknown number se/],
  },
  { id: 'refund', pattern: 'refund_cashback', weight: 2, re: [/refund|cashback/] },
  {
    id: 'prize',
    pattern: 'lottery_prize',
    weight: 2,
    re: [/lottery|\binaam\b|\bkbc\b|\bprize\b|lucky draw|jeet (?:gaye|liya|gaya|gayi)|you (?:have )?won/],
  },
  {
    id: 'investment',
    pattern: 'investment_tip',
    weight: 2,
    re: [/trading|share market|stock tip|crypto|bitcoin|telegram group|invest/],
  },
  {
    id: 'job_offer',
    pattern: 'job_task',
    weight: 2,
    re: [/part ?time|work from home|ghar baithe (?:kamai|kamaye)/],
  },
  {
    id: 'authority_claim',
    pattern: 'digital_arrest',
    weight: 2,
    re: [/\b(?:cbi|customs|narcotics|ncb|crime branch|cyber cell|trai)\b|money laundering|\bdrugs\b/],
  },

  // ---- weight 1: context only ----
  {
    id: 'money',
    pattern: 'unknown',
    weight: 1,
    re: [
      /\b(?:paise|paisa|payment|pay|transfer|rupaye|rupees|upi|gpay|google pay|phonepe|paytm|bhejo|bhejne|bhejiye)\b|₹/,
    ],
  },
  {
    id: 'official',
    pattern: 'unknown',
    weight: 1,
    re: [/\b(?:bank|officer|sahab|manager|department|vibhag|sarkari)\b/],
  },
];

export function evaluateRules(text: string): RuleResult {
  const t = normalize(text ?? '');
  if (!t) return { hits: [], risk: null, topPattern: null };

  const hits: RuleHit[] = [];
  for (const rule of RULES) {
    let matched = '';
    const ok = rule.re.every((re) => {
      const m = re.exec(t);
      if (m) matched = matched ? `${matched} + ${m[0]}` : m[0];
      return Boolean(m);
    });
    if (ok)
      hits.push({ id: rule.id, pattern: rule.pattern, weight: rule.weight, matched: matched.slice(0, 80) });
  }

  const sum = hits.reduce((s, h) => s + h.weight, 0);
  const risk: Risk | null =
    hits.some((h) => h.weight === 3) || sum >= 4 ? 'high' : sum >= 2 ? 'medium' : null;

  // Strongest specific pattern; generic signals (pattern "unknown") never win over a specific one.
  const scores = new Map<PatternId, number>();
  for (const h of hits) {
    if (h.pattern !== 'unknown') scores.set(h.pattern, (scores.get(h.pattern) ?? 0) + h.weight);
  }
  let topPattern: PatternId | null = null;
  let best = 0;
  for (const [p, s] of scores) {
    if (s > best) {
      best = s;
      topPattern = p;
    }
  }
  if (!topPattern && risk) topPattern = 'unknown';

  return { hits, risk, topPattern };
}

/** Did the user say money already went, or that they shared an OTP/PIN? */
export function detectAlreadyPaid(text: string): boolean {
  const t = normalize(text ?? '');
  return /(?:paise|paisa|payment|money|rupaye|rupees|₹|\d{3,})\s.{0,30}(?:bhej (?:diye|diya|di)|de (?:diye|diya)|kar (?:diye|diya)|transfer kar|sent|paid)|maine (?:paise |payment )?(?:bhej|transfer|pay kar)|already (?:paid|sent)|i (?:have )?(?:paid|sent|transferred)|(?:otp|pin) (?:bata|de) (?:diya|di|diye)|(?:shared|gave|told) (?:the |my )?(?:otp|pin)/.test(
    t,
  );
}

/** First rupee amount mentioned (₹ / rs / rupees), from the raw text. */
export function extractAmount(text: string): number | null {
  const m =
    /(?:₹|\brs\.?|\binr)\s?([\d,]+(?:\.\d+)?)/i.exec(text) ??
    /\b([\d,]{3,}(?:\.\d+)?)\s?(?:rupaye|rupees|rupay|rs\b|रुपये|रुपए)/i.exec(text);
  if (!m?.[1]) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 && n < 1e10 ? n : null;
}
