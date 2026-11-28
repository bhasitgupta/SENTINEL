# PRD: Sentinel (Pehle Poocho)

| | |
|---|---|
| **Product** | Sentinel, a voice-first scam guardian |
| **Version** | 1.0 (hackathon prototype) |
| **Track** | Everyday access (civic crossover) |
| **Owner** | Team lead: Arnav Chouksey · Design/Dev: Bhasit Gupta |
| **Status** | In build, Round 2 (27–30 Nov 2026) |

## 1. Problem

Older people and first-time smartphone users in India are scammed over the phone by callers pretending to be police, CBI, bank, KYC or electricity officials. The caller creates fear and urgency, isolates the victim ("don't tell anyone") and pushes an instant UPI or bank transfer. The person has nobody to check with in that moment.

- Indians lost **at least ₹22,495 crore to cyber fraud in 2025**, across **28.15 lakh complaints** (I4C data via ThePrint), about 7,700 complaints a day.
- Worldwide, about **$442B** a year is lost to scams across 42 markets (GASA/Feedzai 2025), and **38% of victims find reporting too complicated**.
- Existing tools don't reach these users: Google's scam detection in India works only on Pixel 9+ in Hindi and English. Truecaller is caller ID, not advice.

## 2. Vision

> "Before you send money, just tell me what the caller said."

One calm voice, in the user's own language, that answers in seconds, says plainly whether it's a scam, gives **one** clear action, brings in the family and, if money already went, gets the complaint filed fast.

## 3. Users and personas

**P1: Kamla ji, 67, retired teacher, Jabalpur (primary).** She lives alone and her son works in Pune. She has a ₹8,000 Android phone, weak eyesight, types slowly and speaks Hindi with Bundeli words. She panics when "CBI" calls about her Aadhaar.
*Needs:* talk, not type; big clear answer; reassurance; reach her son instantly.

**P2: Rohit, 34, son in Pune (secondary).** He sets up the app for his mother and wants alerts the moment something suspicious happens.
*Needs:* easy setup, WhatsApp alert, a history of checks.

**P3: Ramesh, 52, kirana owner, first-time smartphone user (tertiary).** He gets "KYC update or account blocked" messages. He mixes Hindi and English.

## 4. Goals and non-goals

**Goals (prototype)**
- G1: A user can describe a suspicious call **by voice only** and hear a verdict in **under 15 seconds** after they stop speaking.
- G2: Verdicts are correct on the evaluation set: **≥ 90%** of scam samples rated high/medium, **zero** scam samples rated low.
- G3: A family member can be alerted in **one tap**.
- G4: "I already paid" leads to 1930 in one tap plus a ready complaint summary.
- G5: Works in Hindi, Hinglish and English, with Indian accents.

**Non-goals (v1)**
- Listening to or recording live phone calls.
- Blocking calls or numbers.
- Automatically filing complaints on the government portal (we prepare, the user files).
- Native Android/iOS apps (PWA only).
- WhatsApp Business API bot and missed-call IVR (roadmap, see §9).

## 5. Core user stories

| ID | As a… | I want to… | So that… |
|----|-------|-----------|----------|
| US-1 | older user | tap one big button and say what the caller said | I don't have to type |
| US-2 | older user | be asked a simple follow-up question if needed | the answer is accurate |
| US-3 | older user | hear back what I said before the verdict | I know it understood me |
| US-4 | older user | hear a clear verdict and one action | I know exactly what to do |
| US-5 | older user | alert my son or daughter with one tap | family can step in |
| US-6 | older user who already paid | call 1930 and get a ready complaint | I can act within the critical first hours |
| US-7 | family member | save up to 3 contacts and language | alerts reach the right people |
| US-8 | family member | see past checks | I know what my parent is facing |
| US-9 | judge / demo viewer | run sample scenarios without a mic | the demo always works |

## 6. Feature list (MoSCoW)

| Priority | Feature |
|----------|---------|
| **Must** | Mic capture (tap to start/stop, ≤ 25 s) · Sarvam STT (code-mixed) · LLM scam analysis + rule safety net · follow-up questions (max 2) · read-back confirmation · spoken + visual verdict · 1930 call button · complaint summary · WhatsApp family alert (wa.me) · demo mode with sample scenarios · language picker (hi, hinglish, en) · consent screen |
| **Should** | Family setup + check history (Supabase) · "Was this helpful?" voice/tap feedback · noise and empty-audio handling · keyboard fallback |
| **Could** | More languages (Marathi, Bengali, Tamil) · daily check-in reminder · shareable scam explainer cards |
| **Won't (v1)** | Live call monitoring · native apps · IVR · auto-filing complaints |

## 7. Success metrics

**Demo and prototype**
- Time to verdict (stop speaking → audio starts): p50 < 8 s, p95 < 15 s.
- Evaluation set: ≥ 90% recall on scams; 0 scams rated "low".
- Demo mode runs all 3 scenarios end-to-end without errors.

**Pilot (post-hackathon, 100 older adults in Jabalpur)**
- ≥ 8 in 10 high-risk checks end without payment (48-hour follow-up call).
- ≥ 50% of family alerts opened.
- ≥ 40% of users return for a second check within 30 days.

## 8. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| False "low risk" on a real scam | Rules can only **raise** risk; unclear → amber; every verdict ends with "call 1930 if unsure" |
| STT mishears in noise/accent | Read-back confirmation; repeat numbers digit by digit; retry prompts |
| LLM/STT API down during demo | Rule-based fallback verdict; demo mode with pre-recorded transcripts |
| Privacy concerns | No raw audio stored; consent screen; data minimisation (see SECURITY_PRIVACY.md) |
| Vercel/Supabase limits | Health checks; Supabase optional for the core flow |

## 9. Roadmap (after the hackathon)

1. WhatsApp voice-note bot (WhatsApp Cloud API) using the same backend.
2. Missed-call callback for feature phones (Plivo/Exotel + Sarvam).
3. Bank, telco and insurer B2B2C partnerships.
4. More Indian languages, then NRI family plans and global markets.

## 10. Business model (for the deck)

- Family plan (₹99–299/month, an assumption to validate).
- B2B2C: per-protected-customer fee for banks, fintechs, telcos and insurers.
- Unit cost: about ₹1–3 per check (STT + LLM + TTS).
