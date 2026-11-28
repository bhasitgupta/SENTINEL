<p align="center">
  <img src="public/logo.svg" width="112" height="112" alt="Sentinel logo: a burgundy shield guarding a voice waveform">
</p>

<h1 align="center">Sentinel</h1>

<p align="center">
  <strong>Pehle poocho, phir paisa bhejo.</strong><br>
  A voice guardian that older people in India talk to <em>before</em> they pay a suspicious caller.
</p>

<p align="center">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Languages" src="https://img.shields.io/badge/Hindi%20%C2%B7%20Hinglish%20%C2%B7%20English-voice-6D001A">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white">
  <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-ffffff">
</p>

---

## The problem

Every day, older people in India get calls from a fake CBI officer, a "bank manager" who needs an OTP, or a stranger who says their son has been in an accident. The callers are calm, urgent and convincing. By the time the family hears about it, the money is gone.

Most scam-awareness tools expect people to read long articles or install complicated apps. The people most at risk need something simpler: someone to ask, in their own language, right now.

## What Sentinel does

Tap one big button and describe what happened, by voice, in **Hindi, Hinglish or English**. Sentinel listens, asks at most two short questions, reads back what it understood, and then speaks a clear verdict:

| Verdict                | Meaning          | What you see and hear                                         |
| ---------------------- | ---------------- | ------------------------------------------------------------- |
| ⛔ **KHATRA**          | This is a scam   | Red card, one action ("Phone kaat dijiye, paise mat bhejiye") |
| ⚠️ **SAAVDHAAN**       | Something is off | Amber card, what to check before doing anything               |
| ✅ **THEEK LAGTA HAI** | Looks genuine    | Green card, still a reminder to stay careful                  |

Every verdict ends with the national cyber-crime helpline **1930**. From the verdict, one tap calls or WhatsApps a family member. If money has already gone, Sentinel switches to a calm recovery screen: call 1930 now, block the account, and copy a ready-made complaint summary for cybercrime.gov.in.

## Features

- **Voice in, voice out.** Speech-to-text with Sarvam `saaras:v3` or Groq Whisper `whisper-large-v3` (each falls back to the other) that detects whether you spoke English or Hindi; answers spoken by a natural Indian female voice (Sarvam `bulbul:v3`, speaker `priya`), with the device's best natural female voice as a fallback.
- **Follows your language.** Speak English with the app in Hindi (or the other way round) and Sentinel answers in the language you spoke.
- **Built for older users.** Text never below 20 px, touch targets at least 56 px, one action per screen, risk shown by colour, icon _and_ word, screen-reader announcements for everything spoken.
- **Conversation, not a form.** Up to two follow-up questions, a read-back ("CBI ne paise maange. Sahi hai?") and yes/no by voice or tap.
- **Family in one tap.** Save up to three family contacts; the verdict screen calls them or sends a prefilled WhatsApp alert.
- **"I already paid" recovery.** 1930 call button, step-by-step actions and a complaint summary with amount, method and caller details.
- **Works without a microphone.** Type instead, or play one of four sample scenarios.
- **Desktop and phone.** One-hand phone layout; a two-column desktop layout; Space bar to talk on a keyboard.
- **Installable app.** Progressive web app with its own icon.
- **Language anytime.** Switch between हिन्दी, Hinglish and English from the top bar.

## How it decides

Sentinel combines an LLM with a deterministic rule engine, and the rules can only ever make a verdict **stricter**.

```mermaid
flowchart LR
    A[Voice or text] --> B[Speech-to-text]
    B --> C[Rule engine<br/>Hindi + Hinglish + English patterns]
    B --> D[LLM analysis<br/>JSON, schema-validated]
    C --> E{Safety policy}
    D --> E
    E -->|follow-up or read-back| F[Ask the user]
    E -->|verdict| G[Verdict card + spoken answer + 1930]
    G --> H[Call / WhatsApp family]
    G --> I[Already paid: recovery + complaint]
```

**Safety rules that no code path can break:**

1. `finalRisk = max(llmRisk, ruleRisk)`. A scam the rules recognise is never shown as safe.
2. A "looks fine" answer with confidence below 0.7 becomes "be careful".
3. Every verdict, spoken and written, ends with the 1930 line exactly once.
4. Sentinel never asks for an OTP, PIN, CVV, password, account or Aadhaar number. Any generated text that does is replaced.
5. If the LLM is slow, rate-limited or down, the rule engine answers on its own and never says "safe".

**Scam patterns it knows:** digital arrest, KYC / account block, electricity disconnection, lottery and prizes, investment tips, family emergency, OTP and PIN requests, remote-access apps, courier and parcel threats, task-based job offers, and refund / cashback tricks.

## Privacy and security

- **No recordings, no transcripts.** Audio is processed in memory and discarded. Stored check summaries have numbers masked.
- **Keys stay on the server.** All provider keys are server-only and validated at request time; nothing secret reaches the browser.
- **Hardened responses.** Per-request Content-Security-Policy nonce, `frame-ancestors 'none'`, HSTS, `nosniff`, strict referrer and permissions policies, no `x-powered-by`.
- **Every input checked.** Zod schemas on every API input and LLM output, streamed size limits (32 KB JSON, 2 MB audio), WAV headers parsed and duration-checked on the server.
- **Abuse limits.** Rate limits per device and per IP, same-origin checks on state-changing requests, error messages that never leak internals.
- **Database locked down.** Optional Supabase storage with row-level security on and no public policies.
- **Supply chain.** `npm audit` clean, secret scanning on every push, self-hosted fonts (no third-party requests from visitors).

## Tech stack

| Layer              | Choice                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| App                | Next.js 15 (App Router), React 19, TypeScript (strict)                                                    |
| Styling and motion | Tailwind CSS 4, Three.js voice orb, Lenis smooth scroll, CSS motion that respects reduced-motion settings |
| Voice              | Sarvam AI (`saaras:v3`, `bulbul:v3`), Groq Whisper (`whisper-large-v3`), Web Speech fallback              |
| Reasoning          | Any OpenAI-compatible chat API (tested with Groq `openai/gpt-oss-120b`)                                   |
| Validation         | Zod 4                                                                                                     |
| Data (optional)    | Supabase Postgres with row-level security                                                                 |
| Quality            | Vitest (unit, API, component), Playwright end-to-end, ESLint, Prettier                                    |
| Delivery           | Docker (multi-stage, non-root, read-only), Docker Compose, Vercel, GitHub Actions                         |

## Project structure

```
app/            Pages and thin API route handlers (transcribe, analyze, speak, checks, family, health)
components/     UI: talk flow, verdict card, family, onboarding, voice orb
hooks/          Client state machine: recorder, audio player, conversation, family
lib/scam/       Pure scam engine: rules, normalisation, safety policy, verdicts, complaint
lib/voice/      Speech-to-text and text-to-speech providers, WAV checks, speakable numbers
lib/llm/        OpenAI-compatible client and prompts
lib/i18n/       All user-facing text in Hindi, Hinglish and English
lib/db/         Optional Supabase repository
supabase/       Database migration with row-level security
tests/          Unit, API, component and end-to-end tests
eval/           30 labelled scam / genuine cases for live evaluation
docs/           Product, design and engineering specifications
android/, ios/  Native app projects (Capacitor); Android guard in android/app/src/main/java/.../guard
```

## Quality

- 144 unit, API and component tests; 7 Playwright end-to-end flows on a mobile viewport.
- Over 90% line coverage on the scam engine and voice pipeline.
- A 30-case live evaluation in three languages checks that no scam is ever rated low risk.
- Continuous integration runs lint, type checks, tests, a production build, end-to-end tests, a Docker build and a secret scan on every push.

## Mobile app (Android and iOS)

Sentinel is built for phones first and ships as a real native app (Capacitor 8, projects in `android/` and `ios/`, app id `app.sentinel.pehlepoocho`):

- **Its own interface inside the app.** The screens are bundled into the app; only the AI calls go to the Sentinel API, so every key stays on the server.
- **The phone's own voice.** Speech recognition and speech use the phone's Google (Android) or Apple (iOS) voices for Hindi, Hinglish and Indian English.
- **Phone protection (Android).**
  - _Message check_: every new SMS is checked on the phone; a scam (OTP or PIN request, money request, arrest threat, KYC/account-block threat, screen-share app, APK link and more) raises a notification. Normal bank OTP and debit alerts are ignored.
  - _Inbox scan_: checks the last 30 days of messages and lists the suspicious ones with the reasons.
  - _Call warning_: when a number that is not in your contacts calls, Sentinel shows a warning card over the call screen and a notification. It never blocks or listens to calls (no app can hear call audio); after the call, just tell Sentinel what was said.
  - Message text never leaves the phone. Only when you tap "Ask Sentinel" is that one message sent for a full check.
- **iPhone** gets the app and the phone voice; iOS does not allow any app to read SMS or watch calls.
- Every push builds an installable Android APK in GitHub Actions (`android` workflow, artifact `Sentinel-android-apk`), with unit tests for the on-device fraud scorer. The iOS project opens in Xcode on a Mac.

## Deployment

Sentinel ships ready for two targets:

- **Docker.** `Dockerfile` and `docker-compose.yml` build a small production image that runs as a non-root user on a read-only filesystem, with a built-in health check.
- **Vercel.** `vercel.json` configures the framework, the Mumbai (`bom1`) region and API time limits.

Configuration lives in environment variables documented in [`.env.example`](.env.example). Without any keys the app still runs: verdicts come from the rule engine and demo scenarios, and the browser speaks the answers.

## Emergency help

If you or someone you know has lost money to a scam in India, call the **National Cyber Crime Helpline 1930** immediately, or report at [cybercrime.gov.in](https://cybercrime.gov.in). The first hours matter most.

## License

Released under the [MIT License](LICENSE).
