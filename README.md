<p align="center"><img src="public/logo.svg" width="96" height="96" alt="Sentinel logo"></p>

# Sentinel · Pehle Poocho

> A voice guardian that older people in India talk to **before they pay** a suspicious caller.
> Scaler × Wispr Flow "India Runs on Voice" hackathon, Round 2.

**Live link:** _add after deploy_ · **Health:** `/api/health`

Tap one big button, say what the caller said (Hindi, Hinglish or English), hear a calm verdict in seconds, get **one** action, alert family in one tap, and if money already went, call **1930** with a ready complaint.

## Features

- Voice in, voice out: Sarvam `saaras:v3` or Groq `whisper-large-v3` speech-to-text (each falls back to the other), Sarvam `bulbul:v3` text-to-speech, browser speech fallback.
- Scam brain: OpenAI-compatible LLM **plus a deterministic rule engine that can only raise risk**. A scam is never marked safe.
- Follow-ups (max 2), read-back confirmation, yes/no by voice or tap, max 2 corrections.
- Verdict card (colour + icon + word), family call / WhatsApp alert, "I already paid" → 1930 + complaint summary.
- Demo mode (4 scenarios) that works with the LLM or the network down. Keyboard fallback.
- Family contacts + check history (Supabase, optional). Core flow works without it.
- Black · Burgundy · White design, Three.js voice orb that reacts to your voice, Lenis smooth scroll, PWA.

## Quick start

```bash
cp .env.example .env.local      # fill in the keys (see below)
npm ci
npm run dev                     # http://localhost:3000
```

| Command                             | What it does                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run check`                     | lint + typecheck + unit/API/component tests                                                    |
| `npm run test:cov`                  | tests with coverage (gate: 80% lines on `lib/scam`, `lib/voice`)                               |
| `npm run build && npm run test:e2e` | Playwright E2E (Pixel 7, APIs mocked)                                                          |
| `npm run eval`                      | live LLM evaluation on 30 cases (costs money). Free tiers: `EVAL_DELAY_MS=15000 EVAL_LIMIT=10` |
| `docker compose up --build`         | production container on :3000                                                                  |

### Environment

| Variable                                    | Required | Notes                                                                                 |
| ------------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| `SARVAM_API_KEY`                            | no       | Sarvam STT + TTS. Without it: Groq Whisper STT, browser speech                        |
| `SARVAM_STT_MODEL` / `SARVAM_TTS_MODEL`     | no       | default `saaras:v3` / `bulbul:v3`                                                     |
| `SARVAM_TTS_SPEAKER`                        | no       | must match the TTS model (e.g. `ritu`, `priya` for bulbul:v3)                         |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`  | yes      | any OpenAI-compatible `chat/completions` endpoint (we use Groq `openai/gpt-oss-120b`) |
| `LLM_REASONING_EFFORT`                      | no       | `low` for reasoning models like gpt-oss                                               |
| `GROQ_API_KEY`, `GROQ_STT_MODEL`            | no       | Groq Whisper STT (default `whisper-large-v3`); fallback when Sarvam fails             |
| `STT_PROVIDER`                              | no       | `sarvam` or `groq` first                                                              |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | no       | enables family sync + history; run `supabase/migrations/0001_init.sql` first          |
| `RATE_LIMIT_PER_MIN`                        | no       | default 30 per device+IP on AI routes                                                 |

Without keys the app still runs: verdicts come from the rule engine and demo fallbacks, voice uses the browser's speech.

## Architecture

```
Browser (Next.js PWA, mic → 16 kHz WAV) → /api/transcribe (Sarvam STT)
   → /api/analyze (rules + LLM + safety policy) → /api/speak (Sarvam TTS) → verdict card
   → wa.me family alert · tel:1930 · complaint summary
Supabase (optional): profiles, family contacts, check summaries (no audio, no transcripts)
```

Code map: `app/api/*` thin route handlers (`withApi`), `lib/scam/*` pure engine, `lib/voice/*`, `lib/llm/*`, `lib/db/*` I/O, `components/*` UI, `hooks/*` client state machine. Full specs in [`docs/`](docs/); decisions in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Security and privacy

- All keys server-only (never `NEXT_PUBLIC_`), env validated lazily with Zod.
- Per-request CSP nonce, `frame-ancestors 'none'`, HSTS, nosniff, strict Referrer/Permissions policies, no `x-powered-by`.
- Zod on every input and output; body size caps streamed (32 KB JSON, 2 MB audio); WAV header parsed and duration-checked server-side.
- Rate limits per device+IP and per IP; same-origin check on state-changing requests.
- No raw audio or transcripts stored or logged; summaries masked for numbers before storage. Supabase RLS on with no public policies.
- LLM output is schema-validated; prompts harden against injection; any text that asks for OTP/PIN/CVV/password/Aadhaar is replaced.
- `npm audit`: 0 vulnerabilities. CI runs gitleaks.

## Deploy

### Docker

```bash
cp .env.example .env.local   # optional: without keys the rule engine still works
docker compose up --build    # http://localhost:3000
```

Multi-stage `node:24-alpine` image, Next.js standalone output, non-root user, read-only filesystem, all Linux capabilities dropped, health check on `/api/health`. Plain Docker: `docker build -t sentinel .` then `docker run -p 3000:3000 --env-file .env.local sentinel`.

### Vercel

1. Import this repository in Vercel. `vercel.json` sets the framework, the `bom1` (Mumbai) region and a 30 s limit for API routes.
2. Add the variables from `.env.example` under Settings, Environment Variables (Production and Preview). Never prefix them with `NEXT_PUBLIC_`.
3. Deploy, then open `/api/health` on the live URL.

Set the repository variable `APP_URL` to the live URL to enable the uptime workflow.

## Team

Arnav Chouksey (lead) · Bhasit Gupta (design & development). Built by voice with Wispr Flow.
