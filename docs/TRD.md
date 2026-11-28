# TRD: Technical Requirements and Design, Sentinel v1.0

## 1. Architecture overview

```
┌──────────────────────────── Browser (PWA, Next.js client) ────────────────────────────┐
│  useConversation (state machine)                                                      │
│   ├─ useRecorder: MediaRecorder → AudioContext → 16 kHz mono WAV                      │
│   ├─ useAudioPlayer: plays base64 WAV/MP3 from /api/speak, fallback speechSynthesis   │
│   └─ api client (fetch + zod)                                                         │
└───────────────┬───────────────────────────────────────────────────────────────────────┘
                │ HTTPS (same origin)
┌───────────────▼──────────── Next.js Route Handlers (Node runtime, Vercel Functions) ──┐
│ /api/transcribe ──► lib/voice/stt.ts ──► Sarvam speech-to-text (saaras:v3)            │
│ /api/analyze   ──► lib/scam/analyzer.ts ─┬─► lib/llm/client.ts ──► LLM (OpenAI-compat)│
│                                          └─► lib/scam/rules.ts (deterministic)        │
│ /api/speak     ──► lib/voice/tts.ts ──► Sarvam text-to-speech (bulbul)                │
│ /api/checks, /api/family, /api/feedback ──► lib/db/repo.ts ──► Supabase Postgres      │
│ /api/health                                                                          │
│ middleware: rate limit, device-id check, request id, JSON logging                     │
└───────────────────────────────────────────────────────────────────────────────────────┘
```

**Why a single Next.js app (frontend + backend in one repo)?** One deploy on Vercel gives the live link, one Docker image covers the codebase template, there is no CORS, and it's the fastest path for a 4-day build. Route handlers are the backend.

## 2. Tech stack and versions

| Layer | Choice | Reason |
|-------|--------|--------|
| Framework | Next.js 15, App Router, TypeScript 5 (strict) | SSR + API routes in one app; first-class Vercel support |
| Styling | Tailwind CSS 4 | Fast, consistent design tokens |
| Validation | Zod 3 | Shared schemas for API in/out and LLM JSON |
| STT | Sarvam `saaras:v3` (REST, ≤ 30 s) | Best Indian-language + code-mixed accuracy; ₹ pricing |
| TTS | Sarvam `bulbul:v3` (stable) or `bulbul:v4-flash` (latest), env-configurable | Natural Hindi voices |
| LLM | Any OpenAI-compatible chat API (env-configurable). Default suggestion: a fast, cheap model with JSON output | Swappable; avoids lock-in |
| DB | Supabase (Postgres 15), `@supabase/supabase-js` v2 | Free tier, SQL, quick setup |
| Tests | Vitest + Testing Library, Playwright, MSW for HTTP mocks | Fast unit + reliable E2E |
| CI/CD | GitHub Actions + Vercel Git integration | Preview per PR, prod on `main` |
| Container | Docker multi-stage, Node 20 alpine, Next standalone output | Hackathon Docker template |

> **Verify model IDs at build time.** Sarvam renames models often. Check https://docs.sarvam.ai (or connect Claude Code to the Sarvam docs MCP server at `https://docs.sarvam.ai/_mcp/server`). All model IDs live in env vars so they can change without a code change.

## 3. Conversation state machine (client)

```
            ┌──────────── error (retryable) ────────────┐
            ▼                                            │
 IDLE ──tap──► RECORDING ──tap/25s──► TRANSCRIBING ──► ANALYZING ──┬─► FOLLOW_UP (speak q) ──► (auto) RECORDING
   ▲                                                              ├─► CONFIRM (speak read-back) ──► RECORDING (yes/no)
   │                                                              └─► VERDICT (speak) ──┬─► PAID (if alreadyPaid / tapped)
   └──────────────────────────── "Nayi jaanch" (new check) ◄──────────────────────────────┘
```

- States: `idle | recording | transcribing | analyzing | speaking | awaiting_answer | verdict | paid | error`.
- Context: `{ checkId, language, turns: Turn[], followUpsAsked, correctionsAsked, step: 'follow_up'|'confirm'|'verdict'|null, verdict?, error? }`.
- After an assistant `follow_up` or `confirm` is spoken, the UI shows the big mic again with the question on screen. Auto-start recording after speech ends is **off** by default (older users get startled); one tap to answer.

## 4. Request flow (happy path)

1. User taps mic → `useRecorder.start()`.
2. User taps stop → WAV Blob (16 kHz mono) → client checks duration ≥ 1.5 s and RMS level.
3. `POST /api/transcribe` (multipart: `audio`, `language`) → `{ transcript, detectedLanguage, durationMs }`.
4. Client appends `{ role: 'user', text }` to turns → `POST /api/analyze` `{ checkId, language, turns, followUpsAsked, correctionsAsked, demo? }`.
5. Server: run `rules.evaluate(allUserText)` → call LLM with system prompt + turns → parse with Zod → apply safety policy (max risk, confidence floor, limits) → return next step.
6. Client → `POST /api/speak` `{ text, language }` → `{ audioBase64, mimeType }` → play.
7. On verdict: render card, then `POST /api/checks` (summary only).

## 5. Key design decisions (ADRs, short form)

| # | Decision | Alternatives | Why |
|---|----------|--------------|-----|
| ADR-1 | Client-side WAV encoding | Send webm/opus | Sarvam reliably accepts WAV; avoids codec surprises across browsers |
| ADR-2 | Stateless `/api/analyze` (client sends turns) | Server session store | No Redis needed; serverless-friendly; easy to test |
| ADR-3 | Rules can only raise risk | LLM-only | Safety: an LLM miss can't turn a scam green |
| ADR-4 | Read-back confirmation before verdict | Direct verdict | Catches STT errors in noise/accents; builds trust |
| ADR-5 | wa.me + tel: links | WhatsApp Business API, Twilio | Zero setup, zero cost, works on every phone |
| ADR-6 | Env-configurable model IDs and LLM base URL | Hardcoded | Providers rename models; swap if one is down |
| ADR-7 | Supabase optional for core flow | Required | Demo resilience (NFR-03) |
| ADR-8 | Separate `/api/speak` call (not bundled into analyze) | Return audio from analyze | Text renders immediately; audio can retry independently |

## 6. Performance budget (per check turn)

| Step | Budget |
|------|--------|
| WAV encode (client) | < 300 ms |
| Upload 0.8 MB on 4G | < 1.5 s |
| Sarvam STT | < 2.5 s |
| LLM (JSON, ≤ 400 output tokens) | < 4 s |
| Sarvam TTS (≤ 400 chars) | < 1.5 s |
| **Total** | **< 10 s** |

Set `export const maxDuration = 30` on AI route handlers (Vercel). Use `runtime = 'nodejs'`.

## 7. Error handling strategy

| Failure | Behaviour |
|---------|-----------|
| Mic permission denied | Instruction screen + demo mode + keyboard fallback |
| Silent/short audio | Spoken retry prompt, no upload |
| STT error/timeout | One retry; then "Network dheema hai, dobara boliye" + keyboard option |
| LLM error/invalid JSON | One retry with "return valid JSON only"; then rule-engine verdict (FR-36) |
| TTS error | Browser speechSynthesis; then text only |
| Supabase down | Core flow continues; family/history show "abhi uplabdh nahi" |
| Rate limited (429) | "Thodi der baad koshish karein" |

All API errors return `{ error: { code, message, retryable } }` (see API_SPEC.md).

## 8. Environment variables

| Name | Required | Example | Notes |
|------|----------|---------|-------|
| `SARVAM_API_KEY` | yes | `sk_...` | Server only |
| `SARVAM_STT_MODEL` | no | `saaras:v3` | |
| `SARVAM_TTS_MODEL` | no | `bulbul:v3` | or `bulbul:v4-flash` |
| `SARVAM_TTS_SPEAKER` | no | (pick from Sarvam voice catalog for chosen model) | Calm, slower female/male voice |
| `SARVAM_TTS_PACE` | no | `0.9` | Slightly slower for older users |
| `LLM_BASE_URL` | yes | `https://api.openai.com/v1` | Any OpenAI-compatible endpoint |
| `LLM_API_KEY` | yes | | |
| `LLM_MODEL` | yes | | Fast model with JSON mode |
| `SUPABASE_URL` | no* | | *Needed for family/history |
| `SUPABASE_SERVICE_ROLE_KEY` | no* | | Server only |
| `RATE_LIMIT_PER_MIN` | no | `30` | |
| `APP_URL` | no | `https://sentinel.vercel.app` | For uptime check and OG tags |
| `LOG_LEVEL` | no | `info` | |

Validate all env vars at startup in `lib/env.ts` with Zod. Fail fast on missing required vars.

## 9. Cost estimate (demo week)

About 300 test checks × (~₹0.5 STT + ~₹0.5 LLM + ~₹1 TTS) ≈ ₹600. Sarvam signup credit covers part. Vercel Hobby and Supabase Free tiers are enough.
