# Round 2 Submission Checklist

Submit by **30 Nov 2026, 11:59 PM IST** (aim for 9 PM). Four deliverables:

## 1. Codebase (on the Docker template)
- [ ] Repo public (or shared as instructed), default branch `main`, tagged `v1.0.0`.
- [ ] Uses the organisers' Docker template if one was provided; otherwise our Dockerfile.
- [ ] `docker compose up --build` works from a clean clone with only `.env.local` filled.
- [ ] README: one-line pitch, live link, demo GIF/screenshot, features, architecture diagram, tech stack, local setup, env vars, how to run tests, team.
- [ ] No secrets in the repo (gitleaks green). `.env.example` present.
- [ ] `docs/` folder included (shows engineering depth to judges).

## 2. Live link (working until 2 Dec)
- [ ] Production URL on Vercel, region bom1.
- [ ] `/api/health` OK; uptime workflow enabled with `APP_URL` set.
- [ ] Demo mode works without a mic (judges on laptops).
- [ ] Opened in incognito on desktop + Android: no errors in the console.
- [ ] Sarvam/LLM credits sufficient until 2 Dec (top up ₹500 buffer).

## 3. Video walkthrough (public link), target 2:30–3:00

| Time | Shot | Voiceover (Hinglish/English) |
|------|------|------------------------------|
| 0:00–0:15 | Phone screen, a "CBI officer" WhatsApp call notification | "Har din India mein hazaaron log aise calls par paise bhej dete hain. 2025 mein ₹22,495 crore gaye." |
| 0:15–0:30 | Title card: Sentinel · Pehle Poocho | "Sentinel ek voice guardian hai. Paise bhejne se pehle, bas usse poochiye." |
| 0:30–1:30 | **Live demo on a real phone:** tap mic, speak in Hindi about the digital-arrest call → follow-up → read-back → red verdict spoken aloud | Let the app speak. Minimal voiceover. |
| 1:30–1:50 | Tap "Parivaar ko batayein" → WhatsApp opens with the alert | "Ek tap mein parivaar ko pata chal jaata hai." |
| 1:50–2:10 | "Maine paise bhej diye" → 1930 + complaint summary | "Agar paise chale gaye, toh turant 1930 aur complaint tayyar." |
| 2:10–2:30 | Architecture diagram + "built by voice with Wispr Flow" clip of dictating to Claude Code | "Sarvam speech AI, an LLM with a rule-based safety net that never marks a scam safe." |
| 2:30–2:50 | Impact + roadmap: WhatsApp bot, missed-call line, bank partnerships | "Next: feature phones via missed call, and banks to protect every senior customer." |
| 2:50–3:00 | Live link + team | "Sentinel. Pehle poocho, phir paisa bhejo." |

Recording tips: record the phone with screen recording (Android built-in) + mic; record a backup run with demo mode; captions in English; upload to YouTube as **Unlisted** (or Public if required) and test the link logged out.

## 4. Idea deck (on their theme), 10 slides
1. **Title**: Sentinel · Pehle Poocho, "A voice guardian you talk to before you pay." Team names (Bhasit: lead designer & developer).
2. **The problem**: ₹22,495 crore lost in 2025 · 28.15 lakh complaints · about 7,700 a day · digital arrest, KYC, bijli scams. A one-line story of "Kamla ji".
3. **Who suffers most**: 60+ and first-time smartphone users in Tier-2/3 India; can't type, panic, alone. Existing tools miss them (Pixel-only Google detection, caller-ID apps).
4. **The solution**: three screenshots: speak → verdict → family/1930.
5. **Why voice comes first**: the scam happens by voice in a moment of fear; asking out loud is the natural behaviour; no reading or typing needed.
6. **How it works**: architecture diagram (Sarvam STT → LLM + rule safety net → Sarvam TTS); "rules can only raise risk".
7. **Demo results**: eval set numbers (recall %, 0 scams marked safe, avg time to verdict), languages supported.
8. **Impact and metrics**: pilot plan (100 seniors, Jabalpur), prevented-payment rate target, family alert rate.
9. **Business model and roadmap**: family plan → banks/telcos/insurers B2B2C; WhatsApp bot, missed-call IVR, more languages, then global (diaspora, US 60+, LatAm, Africa).
10. **Ask / close**: "Pehle poocho, phir paisa bhejo." Live link + QR code.

Mark estimates as estimates on the slides (pricing, pilot targets).

## 5. Final hour
- [ ] All four links/files open logged out.
- [ ] The team lead (only the lead can submit) submits; screenshot the confirmation.
- [ ] Freeze `main`.
