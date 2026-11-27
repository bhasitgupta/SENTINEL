/** Indian-system number words (crore / lakh / hazaar / sau) for Roman Hindi, Devanagari and English. */

const ROMAN_0_99 =
  'shunya ek do teen chaar paanch chhah saat aath nau das gyaarah baarah terah chaudah pandrah solah satrah athaarah unnees bees ikkees baaees teyees chaubees pachchees chhabbees sattaees atthaees untees tees iktees battees taintees chauntees paintees chhattees saintees adtees untaalees chaalees iktaalees bayaalees taintaalees chauvaalees paintaalees chhiyaalees saintaalees adtaalees unchaas pachaas ikyaavan baavan tirpan chauvan pachpan chhappan sattaavan atthaavan unsath saath iksath baasath tirsath chaunsath painsath chhiyaasath sadsath adsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar sathattar athhattar unaasi assi ikyaasi bayaasi tiraasi chauraasi pachaasi chhiyaasi sattaasi atthaasi navaasi nabbe ikyaanave baanave tiraanave chauraanave pachaanave chhiyaanave sattaanave atthaanave ninyaanave'.split(
    ' ',
  );

const DEVA_0_99 =
  'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(
    ' ',
  );

const EN_ONES =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export type NumberScript = 'roman' | 'deva' | 'en';

const UNITS: Record<NumberScript, { crore: string; lakh: string; thousand: string; hundred: string }> = {
  roman: { crore: 'crore', lakh: 'lakh', thousand: 'hazaar', hundred: 'sau' },
  deva: { crore: 'करोड़', lakh: 'लाख', thousand: 'हज़ार', hundred: 'सौ' },
  en: { crore: 'crore', lakh: 'lakh', thousand: 'thousand', hundred: 'hundred' },
};

function under100(n: number, script: NumberScript): string {
  if (script === 'roman') return ROMAN_0_99[n] ?? String(n);
  if (script === 'deva') return DEVA_0_99[n] ?? String(n);
  if (n < 20) return EN_ONES[n] ?? String(n);
  const t = EN_TENS[Math.floor(n / 10)] ?? '';
  return n % 10 ? `${t}-${EN_ONES[n % 10]}` : t;
}

/** Whole numbers 0 .. 99,99,99,999 in words. Larger numbers are returned as digits. */
export function numberToWords(n: number, script: NumberScript): string {
  if (!Number.isInteger(n) || n < 0 || n >= 1_000_000_000) return String(n);
  if (n < 100) return under100(n, script);
  const u = UNITS[script];
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  if (crore) parts.push(`${under100(crore, script)} ${u.crore}`);
  if (lakh) parts.push(`${under100(lakh, script)} ${u.lakh}`);
  if (thousand) parts.push(`${under100(thousand, script)} ${u.thousand}`);
  if (hundred) parts.push(`${under100(hundred, script)} ${u.hundred}`);
  if (rest) parts.push(under100(rest, script));
  return parts.join(' ');
}

/** "1930" → "ek nau teen shunya" (digit by digit, VOICE_PIPELINE §6). */
export function digitsToWords(digits: string, script: NumberScript): string {
  return digits
    .split('')
    .map((d) => under100(Number(d), script))
    .join(' ');
}
