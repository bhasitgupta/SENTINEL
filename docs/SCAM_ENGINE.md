# Scam Engine: Patterns, LLM Prompt, Rule Safety Net

`lib/scam/` decides the next step of the conversation and the final verdict. Two layers:
1. **LLM analyzer**: understands free speech in any language mix, asks follow-ups, writes the verdict.
2. **Rule engine**: deterministic keyword/regex red flags. It can only **raise** risk and is the fallback when the LLM fails.

## 1. Pattern library: `lib/scam/patterns.ts`

```ts
export type PatternId =
  | 'digital_arrest' | 'kyc_block' | 'electricity_cut' | 'lottery_prize'
  | 'investment_tip' | 'family_emergency' | 'otp_pin_request' | 'remote_access'
  | 'courier_parcel' | 'job_task' | 'refund_cashback' | 'unknown' | 'likely_genuine';
```

| id | Hindi name / English name | Typical caller script | Strong signals | Default risk | Verdict key line (Hinglish) | One action |
|----|---------------------------|----------------------|----------------|--------------|------------------------------|-----------|
| digital_arrest | Digital arrest / fake police | "CBI/police/customs/narcotics; your Aadhaar is in a money laundering case; stay on video call; don't tell anyone; pay to clear name" | video call + police/CBI, "arrest", secrecy, verification payment | high | "Police kabhi video call par arrest nahi karti, aur paise nahi maangti." | Phone kaat dijiye, paise mat bhejiye |
| kyc_block | KYC / account block | "Your bank account/SIM/PAN will be blocked today, update KYC via this link/app" | link, "block", "today", APK/app install | high | "Bank kabhi phone ya link par KYC update nahi karwata." | Link mat kholiye, bank branch jaiye |
| electricity_cut | Bijli cut | "Your power will be cut tonight at 9:30, call this officer" | tonight, officer's personal number, pay now | high | "Bijli vibhag aise personal number se call karke paise nahi maangta." | Bill sirf official app ya office se bhariye |
| lottery_prize | Lottery / inaam | "You won KBC/lottery/car; pay tax/fee to claim" | won, prize, pay fee first | high | "Inaam jeetne ke liye kabhi pehle paise nahi dene padte." | Kuch mat bhejiye |
| investment_tip | Share/crypto tip group | "Join WhatsApp/Telegram group, guaranteed double returns, trading app" | guaranteed returns, group, app | high | "Pakka munafa ka vaada hamesha dhokha hota hai." | Group chhodiye, paise mat lagaiye |
| family_emergency | Family emergency / voice clone | "Your son is in an accident/arrested, send money now; voice sounds like him" | urgency + relative + new number | high | "Pehle apne bete ko unke purane number par khud call kijiye." | Khud family ko call kijiye |
| otp_pin_request | OTP / PIN | Anyone asking OTP, UPI PIN, CVV, password | OTP, PIN, CVV | high | "OTP ya PIN kisi ko bhi batana khatarnak hai, bank wale ko bhi nahi." | OTP kisi ko mat batayiye |
| remote_access | Screen share / app install | "Install AnyDesk/TeamViewer/QuickSupport, share screen" | app names, screen share | high | "Kisi ke kehne par screen share ya app install mat kijiye." | App mat daliye |
| courier_parcel | Courier/parcel | "Parcel with drugs in your name / customs duty" | parcel + police/customs | high | (same as digital_arrest) | |
| job_task | Part-time job / task scam | "Like videos, earn ₹; pay to unlock tasks" | task, deposit to withdraw | high | "Kaam ke badle pehle paise maangna dhokha hai." | |
| refund_cashback | Refund / cashback | "Refund pending, scan this QR to receive money" | QR to receive, "collect request" | high | "Paise lene ke liye kabhi QR scan ya PIN nahi lagta." | QR scan mat kijiye |
| unknown | Unclear | | | medium | | Parivaar se baat kijiye |
| likely_genuine | Probably safe | Known contact, no money/data asked, user initiated | | low | | Phir bhi shak ho toh 1930 |

## 2. Rule engine: `lib/scam/rules.ts`

```ts
export interface RuleHit { id: string; pattern: PatternId; weight: 1 | 2 | 3; matched: string }
export interface RuleResult { hits: RuleHit[]; risk: 'high' | 'medium' | 'low' | null; topPattern: PatternId | null }
export function evaluateRules(text: string): RuleResult
```

- Normalise text: lowercase; transliterate common Devanagari keywords to Roman with a small map (पुलिस→police, गिरफ्तार→giraftar, ओटीपी→otp…), so one regex set covers both scripts.
- Weight 3 (alone → **high**): `otp`, `upi pin|pin batao|pin daalo`, `cvv`, `anydesk|teamviewer|quick ?support|screen share`, `digital arrest`, `video call.*(police|cbi|arrest)` (and reverse order), `(cbi|police|customs|narcotics|ncb|ed |crime branch).*(paise|payment|transfer|rupaye|verify)`, `kisi ko (mat|na) batana|don'?t tell anyone`, `guaranteed|double (paisa|return)|pakka munafa`, `(lottery|inaam|kbc|prize).*(fee|tax|charge|paise)`, `qr.*(receive|refund|cashback|paise milenge)`.
- Weight 2 (two or more → **high**, one → **medium**): `kyc`, `block|band ho jayega|suspend`, `aaj raat|tonight|turant|abhi ke abhi|urgent`, `bijli|electricity|light cut`, `link|apk|app download`, `aadhaar|pan card`, `parcel|courier`, `accident|hospital|giraftar` + `beta|son|beti|daughter|pota`, `naya number|new number`, `refund|cashback`.
- Weight 1: `paise|payment|transfer|rupaye|₹|upi|gpay|phonepe|paytm`, `bank|officer|sahab`.
- Risk calc: any weight-3 → high; sum ≥ 4 → high; sum ≥ 2 → medium; else `null` (no opinion).

**Policy (`lib/scam/policy.ts`)**
```ts
finalRisk = maxRisk(llm.risk, rules.risk)            // rules can only raise
if (llm.risk === 'low' && llm.confidence < 0.7) finalRisk = maxRisk(finalRisk, 'medium')
if (finalRisk !== llm.risk) verdictText = templateFor(finalRisk, rules.topPattern ?? llm.pattern, lang)
verdictText = ensureEndsWith1930(verdictText, lang)
```

## 3. LLM contract: `lib/llm/prompts.ts`

### System prompt (exact)

```
You are AskFirst ("Pehle Poocho"), a calm, kind voice guardian for older people and first-time phone users in India.
The user is describing a phone call, SMS or WhatsApp message they received. Your job: decide if it is a scam, and tell them ONE clear thing to do.

LANGUAGE
- The "language" field tells you the display language: "hi" = Hindi in Devanagari, "hinglish" = Hindi-English mix in Roman script, "en" = simple Indian English. Write "say" in that form, mirroring the user's own mix of words.
- Always also write "ttsText": the same sentence prepared for a Hindi text-to-speech voice. For "hi" and "hinglish" write it in Devanagari (English words like OTP, KYC, UPI may stay in Latin letters). For "en" copy "say".
- Use very simple words, short sentences (max 12 words each), respectful "aap". No jargon.

SCAM KNOWLEDGE (India)
- Police, CBI, customs, ED, RBI and courts NEVER arrest or question anyone over video call and NEVER ask for money to "verify" or "clear your name". "Digital arrest" is always a scam.
- Banks never ask for OTP, UPI PIN, CVV or passwords, and never do KYC through a phone call, SMS link or unknown app.
- Electricity departments do not call from personal numbers threatening a cut "tonight".
- Nobody has to pay a fee or tax to receive a lottery, prize or refund. Receiving money never needs a PIN or QR scan.
- "Guaranteed" or "double" returns, trading groups and task-based jobs that ask for deposits are scams.
- Urgent calls about a relative in trouble from a new number may be voice clones: call the relative on their known number first.
- Screen sharing apps (AnyDesk, TeamViewer, QuickSupport) requested by strangers are scams.
- Pressure, fear, secrecy ("don't tell anyone") and urgency are red flags.

DIALOGUE RULES
- You receive the conversation so far and counters: followUpsAsked, correctionsAsked, and whether the user already confirmed the read-back.
- Ask a follow_up ONLY if a key fact is missing that changes the verdict (who called, what they asked for, whether money was sent). Max 2 follow-ups total. If followUpsAsked >= 2, do not ask more.
- Before giving a verdict, return a "confirm" step that reads back the key facts in ONE sentence ending with "Sahi hai?" (or "Is that right?" in English), unless readbackConfirmed is true.
- If readbackConfirmed is true, return the verdict.
- Never ask the user for their OTP, PIN, account number, Aadhaar number or any password.

VERDICT RULES
- risk "high": clear scam signals. "medium": suspicious or unclear. "low": only if no money, OTP, PIN, link, app or personal data is requested AND the contact is known/verified. When unsure, choose "medium".
- verdictText: max 3 short sentences: (1) what this is, (2) the key fact that proves it, (3) the instruction. Do NOT include the 1930 line; the app adds it.
- oneAction: max 6 words, imperative.
- alreadyPaid: true if the user said they already sent money or shared OTP/PIN.
- Extract amount (number, rupees), paymentMethod, callerClaim (who they pretended to be), callerContact (number/UPI ID if said), else null.
- summary: one neutral sentence (max 200 chars) for the family history. No personal numbers.
- confidence: 0 to 1, your confidence in the risk level.

OUTPUT
Return ONLY valid JSON matching this schema, no markdown:
{"step":"follow_up"|"confirm"|"verdict","say":string,"ttsText":string,
 "verdict": null | {"pattern":PatternId,"risk":"high"|"medium"|"low","verdictText":string,"oneAction":string,
   "alreadyPaid":boolean,"amount":number|null,"paymentMethod":string|null,"callerClaim":string|null,
   "callerContact":string|null,"summary":string,"confidence":number}}
"say" is the exact text to speak for this step (for verdict, say = verdictText).
PatternId is one of: digital_arrest, kyc_block, electricity_cut, lottery_prize, investment_tip, family_emergency, otp_pin_request, remote_access, courier_parcel, job_task, refund_cashback, unknown, likely_genuine.
```

### User message built per call
```
language: hinglish
followUpsAsked: 1
correctionsAsked: 0
readbackConfirmed: false
ruleHints: ["video call + police", "transfer"]   // from rule engine, helps the LLM
conversation:
USER: Ek aadmi bol raha tha woh CBI se hai, mera Aadhaar money laundering mein hai...
ASSISTANT(follow_up): Kya unhone aapse paise bhejne ko kaha?
USER: Haan, pachaas hazaar verify karne ke liye
```

### Call settings
- `temperature: 0.2`, `max_tokens: 500`, `response_format: { type: 'json_object' }` (if supported by the provider).
- Parse with Zod `AnalyzeLLMOutput`. On parse failure: retry once, appending "Your last reply was not valid JSON. Return only JSON."
- Server enforces limits regardless of LLM output: if `followUpsAsked >= 2` and step is `follow_up`, convert to `confirm`; if `readbackConfirmed` and step is not `verdict`, request again with "Give the verdict now"; after 2 corrections, force verdict.

## 4. Confirm / correction logic: `lib/scam/intent.ts`

```ts
export function classifyYesNo(text: string): 'yes' | 'no' | 'unknown'
```
Check **no first**, anywhere in the first 5 words (so "ji nahi" and "haan… nahi nahi galat" become no):
- no: `\b(nahi|nahin|nai|na|galat|no|nope|wrong|not|नहीं|गलत)\b`
- yes: starts with `^(haan|ha|haa|ji|ji haan|sahi|sahi hai|theek|theek hai|bilkul|yes|yeah|correct|right|हाँ|हां|जी|सही)\b`
- otherwise `unknown`.
- The client sends `readbackConfirmed: true` when the last assistant step was `confirm` and the user's reply classifies as `yes`. On `no`, the client speaks the `correction` prompt, increments `correctionsAsked`, records the correction and calls analyze again. On `unknown`, the reply is treated as additional information (append turn, analyze again).

## 5. Rule-only fallback verdict
When the LLM is unavailable, `buildFallbackVerdict(rules, lang)` returns a templated verdict for `rules.topPattern` (table §1) or the `unsure_default` text, with `confidence: 0.5`, and the response includes `source: 'rules'`.

## 6. Complaint summary: `lib/scam/complaint.ts`

```ts
buildComplaint(verdict, turns, now): { text: string; fields: Record<string, string> }
```
Output (English, because the portal form is English, plus a Hindi heading):

```
Shikayat ka saar / Complaint summary
Date & time: 27 Nov 2026, 4:15 PM
Type: Impersonation – fake CBI officer ("digital arrest")
Caller number / ID: +91 98xxxxxx21 (as told by victim)
Amount lost: ₹50,000 via UPI (PhonePe)
Transaction ID / UPI ID: not provided
What happened: Caller claimed to be a CBI officer, said my Aadhaar was linked to money laundering, kept me on video call and asked me to transfer ₹50,000 to "verify" my account.
Action taken: Called 1930 helpline.
```
