# Implementation Plan (27–30 Nov 2026)

**Hard deadline: 30 Nov, 11:59 PM IST.** Internal target: feature freeze **29 Nov, 11 PM**; 30 Nov is for QA, video and deck only.

Each phase ends with a **checkpoint**: run `npm run check`, commit, push, confirm the Vercel preview works. Claude Code should finish one phase completely before starting the next.

## Before Phase 0 (you, 30 min)
- [ ] Sarvam API key (dashboard.sarvam.ai), test one STT and one TTS call in the playground; pick a calm Hindi voice → `SARVAM_TTS_SPEAKER`.
- [ ] LLM key + base URL + model (a fast model with JSON mode).
- [ ] Supabase project created (Mumbai).
- [ ] GitHub repo + Vercel project connected.
- [ ] Read the Round 2 "See what to build" brief and "How builds are evaluated", and paste anything that changes scope into `docs/ROUND2_BRIEF.md`.
- [ ] Get the organisers' Docker template if one is provided.

---

## Phase 0: Scaffold (27 Nov, ~2 h)
| # | Task | Acceptance |
|---|------|-----------|
| 0.1 | `create-next-app` (TS, App Router, Tailwind, ESLint, `src/` **off**), Prettier, Vitest, Playwright, Husky | `npm run dev` shows a page; `npm test` runs |
| 0.2 | Folder skeleton exactly as BACKEND/FRONTEND_STRUCTURE.md, with placeholder exports | `tsc` passes |
| 0.3 | `lib/env.ts` (lazy), `lib/log.ts`, `lib/http/{handler,errors,rateLimit}.ts` | Unit tests for errors + rate limit |
| 0.4 | `/api/health` | returns ok locally and on the Vercel preview |
| 0.5 | Design tokens in `globals.css`, fonts, `ui/` primitives (Button, BigButton, Card, Chip, Sheet, Spinner) | Storybook not needed; a `/dev/ui` page (dev only) shows them |
| 0.6 | CI workflow + Dockerfile + `.env.example` | CI green; `docker build` passes |
**Checkpoint 0** → deploy preview link works.

## Phase 1: Voice in, voice out (27 Nov, ~4 h)
| # | Task | Acceptance |
|---|------|-----------|
| 1.1 | `lib/client/wav.ts` + tests | wav tests pass |
| 1.2 | `useRecorder` (MediaRecorder → 16 kHz WAV, level meter, 25 s cap, silence guard) | records on a phone; WAV plays back |
| 1.3 | `lib/voice/sarvamClient.ts`, `stt.ts`, `wavInfo.ts` + `/api/transcribe` | A1–A5 pass; real Hindi sentence transcribed correctly |
| 1.4 | `tts.ts` (+ LRU cache, speakable) + `/api/speak` | A13–A14 pass; Hindi audio plays |
| 1.5 | `useAudioPlayer` with autoplay unlock + speechSynthesis fallback | plays after mic tap on Android Chrome |
| 1.6 | Minimal TalkFlow: mic → transcript → speak the transcript back (echo test) | end-to-end echo on a phone < 6 s |
**Checkpoint 1** → "I speak, it repeats me in Hindi" works on the live preview.

## Phase 2: Scam brain (28 Nov, ~5 h)
| # | Task | Acceptance |
|---|------|-----------|
| 2.1 | `lib/schemas/*` (common, analyze, etc.) | types exported, used by both sides |
| 2.2 | `scam/normalize.ts`, `rules.ts` + tests R1–R10 | pass |
| 2.3 | `scam/patterns.ts` (labels/templates in 3 languages), `fallback.ts`, `complaint.ts` + tests | pass |
| 2.4 | `llm/client.ts` (chatJSON, retry, JSON extraction) | mocked tests pass |
| 2.5 | `llm/prompts.ts` (system prompt verbatim from SCAM_ENGINE.md) | snapshot test |
| 2.6 | `scam/policy.ts` + tests P1–P9 | pass |
| 2.7 | `scam/intent.ts` + tests | "ji nahi" → no |
| 2.8 | `scam/analyzer.ts` + `/api/analyze` | A6–A12 pass |
| 2.9 | `eval/cases.json` (30 cases) + `scripts/eval.ts` | eval passes the bar in TEST_PLAN §6 |
**Checkpoint 2** → curl analyze with the digital-arrest text → high-risk verdict JSON.

## Phase 3: Full conversation UI (28 Nov night → 29 Nov morning, ~5 h)
| # | Task | Acceptance |
|---|------|-----------|
| 3.1 | `useConversation` reducer + effects (TRD §3) with reducer unit tests | all transitions tested |
| 3.2 | Screens: ConsentSheet, LanguagePicker, MicButton, LevelRing, Countdown, Transcript/Assistant bubbles, ConfirmButtons | match UI_UX_SPEC S0–S4 |
| 3.3 | VerdictCard + VerdictActions + FeedbackPrompt | S5; component tests pass |
| 3.4 | PaidScreen + copy/clipboard + portal link | S6; E6 passes |
| 3.5 | ErrorPanel + KeyboardFallback | E8–E10 pass |
| 3.6 | Demo mode: `lib/demo/scenarios.ts` + SampleSheet + auto-answers | E2, E3 pass; works with the LLM down |
**Checkpoint 3** → full voice check on a phone: speak → follow-up → confirm → red verdict, in < 15 s per turn.

## Phase 4: Family and history (29 Nov, ~3 h)
| # | Task | Acceptance |
|---|------|-----------|
| 4.1 | Supabase migration + `db/supabase.ts`, `repo.ts`, `memoryRepo.ts` | A15–A18 pass with memoryRepo |
| 4.2 | `/api/family`, `/api/checks`, `/api/checks/[id]` | live Supabase works |
| 4.3 | `/family` page: FamilyForm + CheckHistory | E7 passes |
| 4.4 | WhatsApp alert link + PATCH familyAlerted; call-family button | opens the right chat on a phone |
| 4.5 | Save check after verdict; feedback PATCH | rows visible in Supabase |
**Checkpoint 4** → feature freeze candidate.

## Phase 5: Hardening (29 Nov evening, ~3 h)
| # | Task | Acceptance |
|---|------|-----------|
| 5.1 | Security headers, rate limits on, body size limits | A19 passes; headers present |
| 5.2 | Accessibility pass (UI_UX_SPEC §6) | Lighthouse a11y ≥ 95 on mobile |
| 5.3 | Performance pass: bundle < 200 KB, prewarm TTS cache | Lighthouse perf ≥ 85 mobile |
| 5.4 | PWA manifest + icons | "Add to Home screen" works |
| 5.5 | Run eval again; tune prompt/rules | eval bar met |
| 5.6 | Real-phone QA checklist (TEST_PLAN §7) | all ticked |
**Feature freeze: 29 Nov, 11 PM.** Tag `v1.0.0-rc`.

## Phase 6: Submission (30 Nov)
| Time | Task |
|------|------|
| 10:00–12:00 | Fix only blocker bugs. README with live link, screenshots, setup, architecture diagram |
| 12:00–15:00 | Record the video walkthrough (script in SUBMISSION_CHECKLIST.md); upload as public/unlisted |
| 15:00–18:00 | Idea deck on the organisers' theme |
| 18:00–20:00 | Final verification: live link in incognito, health check, Docker build from a clean clone |
| **By 21:00** | **Submit everything** (3-hour buffer before 11:59 PM) |

## Scope cuts if behind (in this order)
1. Drop the history list (keep family contacts in localStorage only).
2. Drop Supabase entirely (localStorage for contacts).
3. Drop the keyboard fallback.
4. Drop follow-up questions (confirm + verdict only).
**Never cut:** voice in → spoken verdict, rules safety net, demo mode, 1930 + complaint screen.

## Prompts to give Claude Code (dictate them with Wispr Flow)
- Start: "Read CLAUDE.md and every file in docs/. Summarise the plan in 10 lines, then start Phase 0. Stop at Checkpoint 0 and show me what to verify."
- Each phase: "Do Phase N from docs/IMPLEMENTATION_PLAN.md. Write the tests listed in TEST_PLAN.md for this phase first, then make them pass. Run npm run check before you say you're done."
- Bug: "This failed on my phone: <what happened>. Reproduce with a test first, then fix."
