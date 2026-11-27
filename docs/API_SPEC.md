# API Specification

Base: same origin, `/api/*`. All JSON responses. All inputs and outputs validated with Zod schemas in `lib/schemas/`.

## Conventions

- Header `x-device-id: <uuid>` is **required** on every endpoint except `/api/health`. Missing/invalid → 400 `DEVICE_ID_REQUIRED`.
- Response `x-request-id` header on every response.
- Error envelope:
```json
{ "error": { "code": "STT_FAILED", "message": "Speech service unavailable", "retryable": true } }
```

| HTTP | code | retryable |
|------|------|-----------|
| 400 | `VALIDATION_ERROR`, `DEVICE_ID_REQUIRED`, `AUDIO_TOO_SHORT`, `AUDIO_TOO_LONG`, `AUDIO_TOO_LARGE` | false |
| 429 | `RATE_LIMITED` | true |
| 502 | `STT_FAILED`, `TTS_FAILED`, `LLM_FAILED` | true |
| 503 | `DB_UNAVAILABLE` | true |
| 500 | `INTERNAL` | false |

Shared types:
```ts
type AppLanguage = 'hi' | 'hinglish' | 'en';
type Risk = 'high' | 'medium' | 'low';
type Turn = { role: 'user' | 'assistant'; text: string; step?: 'follow_up' | 'confirm' | 'verdict' | 'correction' };
```

---

## GET `/api/health`
200 → `{ "status": "ok", "version": "1.0.0", "time": "ISO", "checks": { "sarvamKey": true, "llmKey": true, "db": "ok" | "unconfigured" | "down" } }`
Never exposes secrets. Used by the uptime workflow.

## POST `/api/transcribe`
Multipart form:
| field | type | rules |
|-------|------|-------|
| `audio` | file (audio/wav) | ≤ 2 MB, 1.5–29 s |
| `language` | AppLanguage | |

200:
```json
{ "transcript": "ek aadmi bol raha tha woh CBI se hai", "detectedLanguage": "hi-IN", "unclear": false, "durationMs": 7420 }
```
Errors: `AUDIO_TOO_SHORT`, `AUDIO_TOO_LONG`, `AUDIO_TOO_LARGE`, `STT_FAILED`, `RATE_LIMITED`.
`export const runtime = 'nodejs'; export const maxDuration = 30;`

## POST `/api/analyze`
Request:
```json
{
  "checkId": "c0a8…uuid",
  "language": "hinglish",
  "turns": [
    { "role": "user", "text": "CBI wala bol raha hai Aadhaar money laundering mein hai, video call pe rehna hai" },
    { "role": "assistant", "text": "Kya unhone paise bhejne ko kaha?", "step": "follow_up" },
    { "role": "user", "text": "haan 50000 verify ke liye" }
  ],
  "followUpsAsked": 1,
  "correctionsAsked": 0,
  "readbackConfirmed": false,
  "demoScenarioId": null
}
```
Rules: 1 ≤ turns ≤ 12; each text ≤ 1,000 chars; last turn must be `user`.

200, one of:
```json
{ "step": "follow_up", "say": "Kya unhone aapse kisi ko na batane ko kaha?", "followUpsAsked": 2, "source": "llm" }
```
```json
{ "step": "confirm", "say": "Aapne bataya ki CBI wale ne video call par 50,000 rupaye maange. Sahi hai?", "source": "llm" }
```
```json
{
  "step": "verdict",
  "say": "Yeh digital arrest scam hai. Police kabhi video call par arrest nahi karti. Paise mat bhejiye. Shak ho toh 1930 par call karein.",
  "verdict": {
    "pattern": "digital_arrest",
    "patternLabel": { "hi": "Digital arrest dhokha", "en": "Fake police / digital arrest" },
    "risk": "high",
    "verdictText": "Yeh digital arrest scam hai. Police kabhi video call par arrest nahi karti. Paise mat bhejiye.",
    "oneAction": "Phone kaat dijiye",
    "alreadyPaid": false,
    "amount": 50000,
    "paymentMethod": null,
    "callerClaim": "CBI officer",
    "callerContact": null,
    "summary": "Caller posing as CBI asked for ₹50,000 on video call to 'verify' Aadhaar.",
    "confidence": 0.95
  },
  "complaint": null,
  "ruleHits": ["video_call_police", "authority_payment"],
  "source": "llm"
}
```
- Every step also includes `ttsText` (Devanagari for hi/hinglish so the Hindi voice pronounces it naturally). The client sends `ttsText` to `/api/speak` and shows `say` on screen. The server appends the 1930 line to both.
- `complaint` is present (see SCAM_ENGINE §6) when `alreadyPaid` is true.
- `source`: `llm` | `rules` | `demo_fallback`.
- `say` for verdicts always ends with the 1930 line.

## POST `/api/speak`
Request: `{ "text": "≤ 600 chars", "language": "hinglish" }`
200: `{ "audioBase64": "UklGR…", "mimeType": "audio/wav", "cached": false }`
Errors: `TTS_FAILED` (client falls back to speechSynthesis).

## POST `/api/checks`
Saves a completed check (no audio, no transcript).
```json
{ "checkId": "uuid", "language": "hinglish", "pattern": "digital_arrest", "risk": "high",
  "alreadyPaid": false, "familyAlerted": false, "summary": "…≤300 chars", "source": "llm", "turnCount": 5, "latencyMs": 7900 }
```
201 → `{ "id": "uuid" }`. If DB unconfigured → 503 `DB_UNAVAILABLE` (client ignores silently).

## PATCH `/api/checks/:id`
`{ "familyAlerted"?: boolean, "helpful"?: boolean }` → 200 `{ "ok": true }`. Only the same device ID can update.

## GET `/api/checks?limit=50`
200 → `{ "items": [ { "id", "createdAt", "pattern", "risk", "alreadyPaid", "familyAlerted", "helpful", "summary" } ] }`

## GET `/api/family`
200 → `{ "profile": { "name": "Kamla", "language": "hinglish" } | null, "contacts": [ { "id", "name": "Rohit", "relation": "beta", "phone": "+919812345678" } ] }`

## PUT `/api/family`
```json
{ "profile": { "name": "Kamla", "language": "hinglish" },
  "contacts": [ { "name": "Rohit", "relation": "beta", "phone": "9812345678" } ] }
```
- Max 3 contacts. Phone normalised to E.164 (+91 + 10 digits starting 6–9). Invalid → 400 `VALIDATION_ERROR` with field path.
- Replaces the full contact list (simple upsert of profile + delete/insert contacts in a transaction or RPC).
200 → same shape as GET.

## Client helper: `lib/client/api.ts`
```ts
api.transcribe(wav: Blob, lang): Promise<TranscribeRes>
api.analyze(req: AnalyzeReq): Promise<AnalyzeRes>
api.speak(text, lang): Promise<SpeakRes>
api.saveCheck(body), api.updateCheck(id, patch), api.listChecks()
api.getFamily(), api.putFamily(body)
```
Every helper adds `x-device-id`, applies a timeout (20 s), parses with the Zod response schema and throws `ApiError { code, retryable }`.
