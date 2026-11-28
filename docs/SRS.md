# SRS: Software Requirements Specification, Sentinel v1.0

Follows a lightweight IEEE 830 structure. Every requirement has an ID so tests (TEST_PLAN.md) and tasks (IMPLEMENTATION_PLAN.md) can trace back to it.

## 1. Introduction

### 1.1 Purpose
This document defines the functional and non-functional requirements of the Sentinel prototype: a mobile-first web app where a user describes a suspicious call by voice and receives a spoken scam-risk verdict with one action.

### 1.2 Scope
In scope: web client (PWA), backend API routes, speech-to-text, LLM analysis, rule-based safety net, text-to-speech, family contacts, check history, complaint summary, demo mode.
Out of scope: live call interception, native apps, IVR, WhatsApp bot, automated government filing.

### 1.3 Definitions

| Term | Meaning |
|------|---------|
| Check | One full session from first recording to verdict |
| Turn | One user utterance or one assistant reply inside a check |
| Verdict | Final output: pattern, risk level, spoken text, one action |
| Risk level | `high` (red), `medium` (amber), `low` (green) |
| STT / TTS | Speech-to-text / text-to-speech (Sarvam AI) |
| Device ID | Random UUID stored on the device that identifies an anonymous user |
| 1930 | India's National Cyber Crime Helpline |

### 1.4 References
PRD.md, TRD.md, API_SPEC.md, SCAM_ENGINE.md, Sarvam docs (https://docs.sarvam.ai).

## 2. Overall description

### 2.1 Product perspective
A standalone Next.js web app deployed on Vercel. It calls the Sarvam AI APIs and an OpenAI-compatible LLM server-side, and stores minimal data in Supabase.

### 2.2 User classes
- **Primary user**: 60+ / low digital literacy, voice only, Hindi/Hinglish/English.
- **Family member**: setup, contacts, history.
- **Demo viewer**: judges using demo mode.

### 2.3 Operating environment
- Android Chrome 110+ (primary), iOS Safari 16+, desktop Chrome/Edge.
- Minimum device: 2 GB RAM Android, 3G/4G network.
- Requires HTTPS (needed for microphone access).

### 2.4 Constraints
- Sarvam STT REST accepts **max 30 s audio per request**, so the client caps recordings at **25 s**.
- Sarvam TTS: max 2,500 characters per request (bulbul:v3), so spoken text must stay under 400 characters.
- Vercel function body limit is 4.5 MB, so audio is sent as 16 kHz mono WAV (≈ 0.8 MB for 25 s).
- Built "by voice" with Wispr Flow (hackathon rule).

### 2.5 Assumptions
- The user has granted microphone permission.
- Family members use WhatsApp.

## 3. Functional requirements

### 3.1 Onboarding and consent
| ID | Requirement |
|----|-------------|
| FR-01 | On first visit, show a consent screen (Hindi + English) explaining: audio is used only to understand the problem, audio is not stored, family alerts are sent only when the user taps. The user must tap "Theek hai" to continue. |
| FR-02 | Generate a device ID (UUID v4) on first visit and keep it in `localStorage` and a cookie `af_device`. |
| FR-03 | The user can pick the language: Hindi (default), Hinglish, English. The choice is saved locally. |

### 3.2 Voice capture
| ID | Requirement |
|----|-------------|
| FR-10 | The home screen shows one large mic button labelled "Bataiye, kya hua?" |
| FR-11 | Tap to start recording, tap again to stop. Recording auto-stops at 25 s. A countdown appears for the last 5 s. |
| FR-12 | Show a pulsing ring with live audio level while recording. |
| FR-13 | Request mic permission only on first tap. If denied, show instructions in large text and offer demo mode / keyboard. |
| FR-14 | Encode audio client-side to 16 kHz mono 16-bit PCM WAV before upload. |
| FR-15 | If the recording is shorter than 1.5 s or the average level is near silence, do not upload; speak "Mujhe theek se sunai nahi diya…" and return to idle. |

### 3.3 Transcription
| ID | Requirement |
|----|-------------|
| FR-20 | Send the WAV to `POST /api/transcribe`, which calls Sarvam `saaras:v3` (mode `codemix` for Hinglish, `transcribe` otherwise) with language auto-detect. |
| FR-21 | Show the transcript in large text on screen. |
| FR-22 | If the transcript has fewer than 3 words, treat it as unclear (same as FR-15). |

### 3.4 Analysis and dialogue
| ID | Requirement |
|----|-------------|
| FR-30 | `POST /api/analyze` takes the conversation turns and returns exactly one next step: `follow_up`, `confirm` or `verdict`. |
| FR-31 | At most **2** follow-up questions per check (enforced server-side). |
| FR-32 | Before any verdict, the server returns a `confirm` step: a one-sentence read-back of the key facts. |
| FR-33 | If the user answers yes ("haan", "ji", "sahi", "yes"…), proceed to verdict. If no, ask the user to repeat only the wrong part, then return to `confirm`. Max 2 corrections, then give the verdict anyway. |
| FR-34 | The verdict contains: `pattern`, `risk`, `verdictText` (≤ 3 short sentences), `oneAction`, `alreadyPaid`, and the extracted `amount`, `paymentMethod`, `callerClaim`, `callerContact` (nullable). |
| FR-35 | The rule engine runs on every transcript. Final risk = max(LLM risk, rule risk). Rules can never lower risk. |
| FR-36 | If the LLM fails, times out (> 12 s) or returns invalid JSON (after 1 retry), use the rule engine verdict. If rules find nothing, return `medium` with a generic "don't pay, ask family, call 1930" verdict. |
| FR-37 | Never return `low` when the LLM's self-reported confidence < 0.7. Downgrade to `medium`. |
| FR-38 | Reply in the same language mix the user used. |

### 3.5 Speech output
| ID | Requirement |
|----|-------------|
| FR-40 | Every assistant step (follow-up, confirm, verdict) is spoken via `POST /api/speak` (Sarvam bulbul) and also shown as text. |
| FR-41 | If TTS fails, fall back to browser `speechSynthesis` with `hi-IN` voice; if that is unavailable, show text only. |
| FR-42 | A "Dobara sunein" (replay) button is shown next to each spoken message. |

### 3.6 Verdict screen and actions
| ID | Requirement |
|----|-------------|
| FR-50 | Full-width verdict card: red/amber/green with icon, the pattern name in Hindi and English, and verdictText. |
| FR-51 | Buttons: "Bete/Beti ko call karein" (tel: first family contact), "Parivaar ko batayein" (wa.me link with prefilled message), "Maine paise bhej diye". |
| FR-52 | Every verdict's spoken and visible text ends with "Shak ho toh 1930 par call karein." |
| FR-53 | If no family contact is saved, the family buttons open the family setup screen. |
| FR-54 | After the verdict, ask "Kya yeh madadgaar tha?" with 👍 / 👎 buttons; store the answer. |

### 3.7 Already paid
| ID | Requirement |
|----|-------------|
| FR-60 | The "already paid" screen shows a giant "1930 par call karein" button (`tel:1930`). |
| FR-61 | Show an auto-generated complaint summary: date/time, what the caller claimed, caller number/ID, amount, payment method, UPI ID/transaction ref if mentioned, and a short incident description. |
| FR-62 | Buttons: "Copy karein" (clipboard) and "cybercrime.gov.in kholen" (new tab). |
| FR-63 | If `alreadyPaid` is true in the verdict, open this screen automatically after the verdict audio. |

### 3.8 Family setup and history
| ID | Requirement |
|----|-------------|
| FR-70 | `/family` page: user's name, language, up to 3 contacts (name, relation, WhatsApp number in Indian format, validated to E.164 +91). |
| FR-71 | Contacts are saved via `PUT /api/family`, keyed by device ID. |
| FR-72 | History list via `GET /api/checks`: time, pattern, risk, whether family was alerted, feedback. Newest first, max 50. |
| FR-73 | A check record is saved after each verdict via `POST /api/checks` (no raw audio, no full transcript; a summary only). |

### 3.9 Demo mode
| ID | Requirement |
|----|-------------|
| FR-80 | "Sample sunein" button on the home screen opens 3 scenarios: (1) fake CBI digital arrest, (2) KYC block SMS, (3) genuine bank call (low risk). |
| FR-81 | Demo scenarios skip the mic and STT: they inject a preset transcript (and preset answers to follow-ups), then run the real analyze and speak APIs. |
| FR-82 | If the analyze API fails during demo, use a stored fallback verdict per scenario so the demo never breaks. |

### 3.10 Keyboard fallback
| ID | Requirement |
|----|-------------|
| FR-90 | A small keyboard icon opens a text box, so a family member can type instead. The text enters the same analyze flow. |

## 4. Non-functional requirements

| ID | Category | Requirement |
|----|----------|-------------|
| NFR-01 | Performance | Stop speaking → verdict audio starts: p50 < 8 s, p95 < 15 s. |
| NFR-02 | Performance | First Contentful Paint < 2 s on a mid-range Android phone over 4G; JS bundle < 200 KB gzipped for the home route. |
| NFR-03 | Reliability | Core flow works without Supabase (history and family become unavailable, with a polite message). |
| NFR-04 | Reliability | LLM/STT/TTS calls have timeouts (STT 15 s, LLM 12 s, TTS 10 s) and one retry for 5xx errors. |
| NFR-05 | Accessibility | WCAG 2.2 AA contrast; body text ≥ 20 px; touch targets ≥ 56 px; every action available by voice or one tap; `aria-live` for spoken messages. |
| NFR-06 | Usability | No screen shows more than 3 actions. No English-only critical text. |
| NFR-07 | Privacy | No raw audio stored anywhere (server memory only during the request). No full transcripts stored; only an LLM summary ≤ 300 chars. |
| NFR-08 | Security | API keys only on the server (never `NEXT_PUBLIC_`). Supabase service role used only in route handlers; RLS enabled with no public policies. |
| NFR-09 | Security | Rate limit: 30 requests/min per device ID + IP on AI endpoints. Audio upload ≤ 2 MB. |
| NFR-10 | Maintainability | TypeScript strict; Zod validation on every API input/output; ESLint + Prettier; ≥ 80% unit-test coverage on `lib/scam` and `lib/voice`. |
| NFR-11 | Portability | Runs on Vercel and in Docker (`next build` with `output: "standalone"`). |
| NFR-12 | Observability | Structured JSON logs per request (route, latency, provider, outcome) without user content. |
| NFR-13 | Availability | Live link must stay up until 2 Dec 2026; a GitHub Actions uptime check runs every 3 h. |

## 5. External interfaces

| Interface | Details |
|-----------|---------|
| Sarvam STT | `POST https://api.sarvam.ai/speech-to-text`, multipart, header `api-subscription-key`, model `saaras:v3` |
| Sarvam TTS | `POST https://api.sarvam.ai/text-to-speech`, JSON, model `bulbul:v3` (or `bulbul:v4-flash`) |
| LLM | OpenAI-compatible `POST {LLM_BASE_URL}/chat/completions` |
| Supabase | Postgres via `@supabase/supabase-js` (server only) |
| Phone dialer | `tel:` links |
| WhatsApp | `https://wa.me/<number>?text=<encoded>` links |

## 6. Traceability

Each FR/NFR maps to at least one test in TEST_PLAN.md and one task in IMPLEMENTATION_PLAN.md.
