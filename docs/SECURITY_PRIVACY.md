# Security and Privacy

AskFirst protects people from fraud, so it must never become a privacy risk itself. Design aligned with India's **Digital Personal Data Protection (DPDP) Act 2023** and DPDP Rules 2025 (phasing in; penalties up to ₹250 crore per breach).

## 1. Data inventory

| Data | Where | Stored? | Retention |
|------|-------|---------|-----------|
| Raw audio | Browser memory → API request memory → Sarvam | **No** (discarded after the request) | 0 |
| Transcript | Browser state, API memory, LLM request | **No** (not in DB, not in logs) | Session only |
| LLM summary (≤ 300 chars) | Supabase `checks.summary` | Yes | 90 days |
| Risk, pattern, flags | Supabase `checks` | Yes | 90 days |
| Family contacts (name, relation, phone) | Supabase | Yes | Until the user deletes |
| User name, language | Supabase `profiles`, localStorage | Yes | Until the user deletes |
| Device ID | localStorage + cookie | Yes | Until cleared |

Third-party processors: Sarvam AI (audio/text, India), LLM provider (text), Supabase (Mumbai region), Vercel (hosting). List them in `/privacy`.

## 2. Consent and transparency
- Consent screen on first visit (FR-01) in simple Hindi + English.
- The family alert is **user-initiated** (one tap opens WhatsApp; we never send messages automatically).
- `/privacy` page: what we collect, why, who processes it, how to delete it.
- Never record or intercept the third-party phone call. The user describes it.

## 3. Secrets
- All keys are server-only env vars (no `NEXT_PUBLIC_` prefix for any key).
- `.env.local` is gitignored; `.env.example` holds placeholders only.
- GitHub secret scanning + push protection on; CI fails if `gitleaks` finds a secret (see WORKFLOW_AUTOMATION.md).
- Supabase service role key used only in `lib/db/supabase.ts`.

## 4. API protection
- Rate limit 30 req/min per device+IP on `/api/transcribe`, `/api/analyze`, `/api/speak` (NFR-09); 429 on excess.
- Upload limits: audio ≤ 2 MB and ≤ 29 s; JSON body ≤ 32 KB; text fields ≤ 1,000 chars.
- Zod validation on every input; unknown fields stripped.
- `/api/speak` only accepts text ≤ 600 chars, so it can't be abused as a free TTS service.
- Security headers in `next.config.ts`: `Content-Security-Policy` (self + Sarvam/LLM not needed client-side since calls are server-side), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self)`, `X-Frame-Options: DENY`.

## 5. Prompt-injection and safety
- The transcript is untrusted. The system prompt is fixed; the transcript is passed only in the user message, inside a clearly labelled `conversation:` block.
- The output is validated by schema; free text is length-limited; the server overrides risk via rules (rules can only raise).
- The app never asks for OTP, PIN, account numbers or Aadhaar; the LLM is told never to ask for them, and `policy.ts` rejects any `say` text matching `/otp|pin|cvv|password|aadhaar number/i` in a request context, replacing it with a template.
- Every verdict ends with the 1930 line; verdicts are framed as advice, not certainty.

## 6. Logging
- Structured logs: requestId, route, status, latency, provider, `source`, risk. **No** transcripts, phone numbers or names.
- Error stacks only in server logs, never in responses.

## 7. Deletion
- `/family` → "Mera data mitayein" (stretch) → `DELETE /api/family` deletes the profile, contacts and checks for the device, then clears localStorage.
