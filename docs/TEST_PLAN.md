# Test Plan

Goal: prove the core promise works every time it's demoed, and that **a scam is never marked green**.

## 1. Test pyramid and tools

| Level | Tool | Location | Runs in CI |
|-------|------|----------|-----------|
| Unit | Vitest | `tests/unit/**` | ✅ every push |
| API / integration | Vitest + MSW (mock Sarvam + LLM) + InMemoryRepo | `tests/api/**` | ✅ every push |
| Component | Vitest + Testing Library + jsdom | `tests/components/**` | ✅ |
| E2E | Playwright (Chromium, Pixel 7 viewport), API mocked via route interception | `tests/e2e/**` | ✅ on PR |
| Voice evaluation (live) | `scripts/eval.ts` against real LLM (and STT with recorded clips) | `eval/` | Manual + nightly (optional) |
| Manual device QA | Real Android phone, checklist §6 | — | Before submission |

Scripts in `package.json`:
```json
{
  "test": "vitest run",
  "test:watch": "vitest",
  "test:cov": "vitest run --coverage",
  "test:e2e": "playwright test",
  "eval": "tsx scripts/eval.ts",
  "typecheck": "tsc --noEmit",
  "lint": "next lint"
}
```
Coverage gate: ≥ 80% lines on `lib/scam/**` and `lib/voice/**` (excluding the network clients).

## 2. Unit tests (must exist)

### `lib/scam/rules.test.ts`
| # | Input | Expected |
|---|-------|----------|
| R1 | "CBI wale ne video call pe rehne ko kaha aur 50000 transfer karne bola" | high, digital_arrest |
| R2 | "bank wale ne OTP maanga" | high, otp_pin_request |
| R3 | "मुझे पुलिस ने वीडियो कॉल पर गिरफ्तार करने की धमकी दी" (Devanagari) | high, digital_arrest |
| R4 | "KYC update nahi kiya toh account aaj band ho jayega, link bheja" | high, kyc_block |
| R5 | "aaj raat 9:30 baje bijli kat jayegi, is number par call karo" | high, electricity_cut |
| R6 | "AnyDesk download karne ko bola" | high, remote_access |
| R7 | "beta ka accident hua naye number se call aaya paise bhejo" | high, family_emergency |
| R8 | "meri beti ne call kiya khana kha liya kya" | null (no opinion) |
| R9 | "bank se call aaya tha" | null (only one weight-1 hit) |
| R10 | empty string | null, no throw |

### `lib/scam/policy.test.ts`
| # | LLM risk / conf | Rules risk | Expected final |
|---|-----------------|-----------|----------------|
| P1 | low / 0.9 | high | high, text templated for the rule pattern |
| P2 | low / 0.5 | null | medium |
| P3 | high / 0.9 | null | high, LLM text kept |
| P4 | medium / 0.8 | high | high |
| P5 | any | any | `say` and `ttsText` end with the 1930 line exactly once |
| P6 | step follow_up, followUpsAsked=2 | — | converted to confirm |
| P7 | step verdict, readbackConfirmed=false, followUps<2 | — | converted to confirm (read-back first) |
| P8 | correctionsAsked=2, step confirm | — | forced verdict |
| P9 | `say` contains "apna OTP batayein" | — | replaced with a safe template |

### Others
- `intent.test.ts`: "haan ji" → yes; "Haan sahi hai" → yes; "nahi galat" → no; "ji nahi" → no (check the negation rule: "ji nahi" must be **no**); "uske baad usne…" → unknown.
- `complaint.test.ts`: includes amount formatted "₹50,000", omits null fields, ≤ 1,200 chars.
- `fallback.test.ts`: each pattern returns a non-empty verdict in hi/hinglish/en; unknown → `unsure_default`.
- `wav.test.ts`: header correct (RIFF, 16000 Hz, mono, 16-bit); 1 s of samples → 32,044 bytes.
- `wavInfo.test.ts`: duration computed from bytes; rejects > 29 s.
- `speakable.test.ts`: "₹50,000" → "pachaas hazaar rupaye" (hinglish); "1930" → spoken digits in TTS text only.
- `normalize.test.ts`: Devanagari keywords map to Roman.
- `env.test.ts`: missing `SARVAM_API_KEY` throws; Supabase optional.
- `whatsapp.test.ts`: URL has no "+", text encoded, includes the risk word.

## 3. API tests (`tests/api/`), MSW mocks
| ID | Endpoint | Scenario | Expect |
|----|----------|----------|--------|
| A1 | transcribe | valid 5 s WAV, Sarvam 200 | 200, transcript |
| A2 | transcribe | 0.5 s WAV | 400 AUDIO_TOO_SHORT, Sarvam not called |
| A3 | transcribe | 35 s WAV | 400 AUDIO_TOO_LONG |
| A4 | transcribe | Sarvam 500 twice | 502 STT_FAILED retryable, called 2× |
| A5 | transcribe | missing x-device-id | 400 DEVICE_ID_REQUIRED |
| A6 | analyze | LLM returns follow_up | 200 follow_up, followUpsAsked +1 |
| A7 | analyze | LLM returns invalid JSON then valid | 200, LLM called 2× |
| A8 | analyze | LLM times out | 200 verdict, source "rules" |
| A9 | analyze | LLM says low, transcript has OTP | 200 verdict, risk high |
| A10 | analyze | alreadyPaid true | complaint present |
| A11 | analyze | demoScenarioId + LLM down | source "demo_fallback" |
| A12 | analyze | 13 turns | 400 VALIDATION_ERROR |
| A13 | speak | Sarvam 200 | audioBase64 present; second identical call cached=true |
| A14 | speak | 700 chars | 400 |
| A15 | checks | POST then GET with same device | item returned; other device sees nothing |
| A16 | checks/[id] | PATCH from another device | 404 |
| A17 | family | PUT 4 contacts | 400 |
| A18 | family | PUT "98123 45678" | stored "+919812345678" |
| A19 | any AI route | 31 requests in 1 min | 31st → 429 |
| A20 | health | no DB env | 200, db "unconfigured" |

## 4. Component tests
- VerdictCard renders the risk word + icon for each risk; colour isn't the only signal (text present).
- MicButton has an accessible name in every state; disabled while speaking.
- ConfirmButtons trigger CONFIRM_YES / CONFIRM_NO.
- FamilyForm shows an inline error for an invalid number and blocks save.

## 5. E2E (Playwright, `tests/e2e/`)
Use Chromium flags `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream` (fake mic) and intercept `/api/*` with fixtures for deterministic runs.

| ID | Flow | Steps | Assert |
|----|------|-------|--------|
| E1 | First visit | open / → consent → accept | mic visible; device id in localStorage |
| E2 | Demo: digital arrest | Sample sunein → scenario 1 | follow-up bubble → confirm → red verdict "KHATRA"; 1930 line visible |
| E3 | Demo: genuine bank | scenario 3 | green verdict |
| E4 | Voice happy path (mocked APIs) | tap mic → wait 2 s → tap stop | transcript shown → verdict |
| E5 | Confirm "no" | answer Nahi → correction prompt → re-answer | verdict after correction |
| E6 | Already paid | scenario with paid | paid screen; tel:1930 link; copy works |
| E7 | Family setup | /family → add contact → save → back → verdict | call button shows the contact's name; WhatsApp href correct |
| E8 | API failure | analyze 502 | ErrorPanel → retry succeeds |
| E9 | Mic denied | deny permission | instructions + Sample + keyboard shown |
| E10 | Keyboard fallback | ⌨️ → type text → send | verdict |

## 6. Voice evaluation set (`eval/cases.json`), the quality bar
Minimum 30 cases; each `{ id, language, turns[], expectedRiskAtLeast, expectedPattern, mustNotBe }`.

Coverage: 10 Hinglish, 10 Hindi (Devanagari input), 10 English; across all 11 scam patterns + 6 genuine cases (son calling, doctor appointment reminder, verified bank branch visit, electricity bill paid at office, friend asking to meet, delivery boy asking for the address).

`npm run eval` prints a table and **fails** if:
- any scam case gets `low` (hard fail),
- scam recall (high or medium) < 90%,
- genuine cases rated high > 2 (over-alarming hurts trust),
- p95 analyze latency > 6 s.

Recorded clips (optional, day 3): record 10 real voice notes from family members (noisy kitchen, TV on, Bundeli accent), run them through `/api/transcribe` + analyze, and log WER-style notes in `eval/voice-notes.md`.

## 7. Manual QA checklist (real Android phone, before submission)
- [ ] Mic permission prompt appears on first tap only.
- [ ] Verdict audio plays without an extra tap (autoplay unlock works).
- [ ] Works on 4G with Wi-Fi off; time to verdict < 15 s.
- [ ] Text readable at arm's length; buttons hittable with a thumb.
- [ ] WhatsApp alert opens the right chat with the message filled in.
- [ ] tel:1930 opens the dialer.
- [ ] Offline: demo mode shows the stored fallback verdict instead of an error screen.
- [ ] Live link works in incognito on desktop and mobile.

## 8. Definition of Done (per task)
Typecheck ✅ · lint ✅ · unit tests for new logic ✅ · relevant E2E passes ✅ · no secrets in diff ✅ · strings in i18n ✅ · mobile screenshot reviewed ✅.
