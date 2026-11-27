# CLAUDE.md: Instructions for the coding agent

You are building **AskFirst (Pehle Poocho)**, a voice-first scam guardian for older people in India. It's a hackathon prototype with a hard deadline (**30 Nov 2026, 11:59 PM IST**), but it must be reliable, safe and clean, because judges will read the code and use the live link.

## Read first (in this order)
1. `docs/PRD.md` → `docs/SRS.md` → `docs/TRD.md`
2. `docs/VOICE_PIPELINE.md`, `docs/SCAM_ENGINE.md`, `docs/API_SPEC.md`, `docs/DATABASE.md`
3. `docs/BACKEND_STRUCTURE.md`, `docs/FRONTEND_STRUCTURE.md`, `docs/UI_UX_SPEC.md`
4. `docs/TEST_PLAN.md`, `docs/IMPLEMENTATION_PLAN.md`
5. `docs/ROUND2_BRIEF.md` if it exists: **the organisers' brief overrides these docs where they conflict.**

The docs are the spec. If something is ambiguous, choose the simplest option that satisfies the SRS requirement IDs, note it in `docs/DECISIONS.md` (one line: date, decision, why), and continue. Don't stop to ask unless a decision is irreversible or changes the product scope.

## Stack (don't change without a strong reason)
Next.js 15 App Router · TypeScript strict · Tailwind CSS · Zod · Sarvam AI (STT `saaras:v3`, TTS `bulbul:v3`) · OpenAI-compatible LLM · Supabase · Vitest · Playwright · Vercel · Docker.
Do not add: UI component libraries, state libraries (Redux/Zustand), ORMs, auth providers, analytics SDKs.

## Commands
```bash
npm run dev          # local dev on :3000
npm run check        # lint + typecheck + unit tests  ← run before saying a task is done
npm run test:e2e     # Playwright
npm run eval         # live LLM eval (needs real keys, costs money; ask before running repeatedly)
npm run build        # production build
docker compose up --build
```

## Workflow
- Work **phase by phase** from `docs/IMPLEMENTATION_PLAN.md`. Finish a phase, run `npm run check`, then stop at its checkpoint and tell the human exactly what to verify (on their phone if voice is involved).
- For logic in `lib/scam/**` and `lib/voice/**`: write the tests from `TEST_PLAN.md` **first**, then implement.
- Small commits with conventional messages (`feat:`, `fix:`, `test:`…). Never commit `.env*` except `.env.example`.
- When an external API's shape is uncertain, check https://docs.sarvam.ai (use the `sarvam-docs` MCP server if configured) instead of guessing. Keep every model ID in env vars.

## Non-negotiable product rules
1. **Rules can only raise risk.** `finalRisk = max(llmRisk, ruleRisk)`. Never let a code path return `low` when the rule engine says medium/high.
2. Low confidence (< 0.7) is never `low`, so it becomes `medium`.
3. Every verdict's `say` and `ttsText` end with the 1930 line, exactly once.
4. Never ask the user for OTP, PIN, CVV, passwords, account or Aadhaar numbers, in any text.
5. **Never store raw audio or full transcripts.** Never log transcripts, names or phone numbers at info level.
6. All API keys are server-only. Nothing secret gets a `NEXT_PUBLIC_` prefix.
7. The core flow (talk → verdict → 1930) must work when Supabase is not configured.
8. Demo mode must work even when the LLM is down (fallback verdicts).
9. All user-facing strings live in `lib/i18n/strings.ts` (hi / hinglish / en). No hardcoded copy in components.
10. Accessibility: text ≥ 20 px, touch targets ≥ 56 px, colour never the only signal, `aria-live` for spoken messages.

## Code conventions
- No `any`; explicit return types on exports; Zod at every boundary (API in/out, LLM output, env).
- Pure logic (no I/O) in `lib/scam/*`; I/O only in `lib/voice/*`, `lib/llm/*`, `lib/db/*`. Inject dependencies into `analyzer` for tests.
- Server-only modules import `'server-only'`; isomorphic modules (`lib/schemas`, `lib/i18n`, `lib/scam/intent.ts`, `lib/scam/patterns.ts`, `lib/demo/scenarios.ts`) must not.
- Route handlers stay thin: wrap with `withApi()`, validate, call one lib function, return JSON.
- Files ≤ ~250 lines; split if larger. Components are function components with named exports.
- Use `fetch` with `AbortController` timeouts; retry once on 5xx/network only.

## Definition of done (every task)
Typecheck ✅ · lint ✅ · tests for new logic ✅ · relevant E2E passes ✅ · strings in i18n ✅ · no secrets ✅ · checked on a 360 px viewport ✅.

## When stuck
- Voice not playing on mobile → check the autoplay unlock on the first tap (VOICE_PIPELINE §5).
- Sarvam 400 → check the WAV is 16 kHz mono PCM, ≤ 29 s, and the model/mode/field names against the docs.
- LLM returns prose → `response_format` unsupported; fall back to JSON extraction + retry (BACKEND_STRUCTURE).
- Build fails on env → env must be validated lazily via `getEnv()`, not at import time.
