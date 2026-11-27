# Backend Structure

The backend is the Next.js **route handlers** in `app/api/**` plus server-only modules in `lib/**`. Every module that touches secrets or I/O (`env`, `http`, `voice`, `llm`, `db`, `scam/analyzer`, `scam/fallback`) imports `'server-only'` so it can never leak into client bundles. **Isomorphic exceptions** (safe to import from the client, must NOT import `server-only` or `env`): `lib/schemas/*`, `lib/i18n/*`, `lib/scam/intent.ts`, `lib/scam/patterns.ts` (labels only), `lib/demo/scenarios.ts` (the client uses its fallback verdicts when the network is down).

## Folder layout

```
app/api/
├── health/route.ts            GET   service status
├── transcribe/route.ts        POST  audio → transcript
├── analyze/route.ts           POST  turns → follow_up | confirm | verdict
├── speak/route.ts             POST  text → audio
├── checks/route.ts            GET list, POST create
├── checks/[id]/route.ts       PATCH familyAlerted / helpful
└── family/route.ts            GET, PUT

lib/
├── env.ts                     Zod-validated env (server only)
├── http/
│   ├── handler.ts             withApi(): request id, device id, rate limit, error mapping, logging
│   ├── errors.ts              ApiError class + code → HTTP status map
│   └── rateLimit.ts           sliding-window limiter (in-memory Map; Upstash adapter optional)
├── log.ts                     JSON logger (no user content)
├── schemas/                   Zod schemas shared by server + client (NO server-only import here)
│   ├── common.ts              AppLanguage, Risk, Turn, PatternId
│   ├── transcribe.ts
│   ├── analyze.ts             AnalyzeRequest, AnalyzeResponse, LLMOutput
│   ├── speak.ts
│   ├── checks.ts
│   └── family.ts
├── voice/
│   ├── sarvamClient.ts        fetch wrapper: base URL, auth header, timeout, retry
│   ├── stt.ts                 transcribe(wav, lang)
│   ├── tts.ts                 synthesize(text, lang) + LRU cache
│   ├── wavInfo.ts             duration from WAV header, validation
│   └── speakable.ts           numbers/₹/1930 → speakable words; strip emojis
├── llm/
│   ├── client.ts              chatJSON({ system, user, schema, timeoutMs }) for OpenAI-compatible APIs
│   └── prompts.ts             SYSTEM_PROMPT, buildUserMessage()
├── scam/
│   ├── patterns.ts            pattern table (labels, templates, actions) per language
│   ├── normalize.ts           lowercase + Devanagari→Roman keyword map
│   ├── rules.ts               evaluateRules(text)
│   ├── policy.ts              applyPolicy(llmOut, rules, ctx) → final step
│   ├── intent.ts              classifyYesNo(text)
│   ├── analyzer.ts            analyze(req) orchestrator (LLM + rules + policy + fallback)
│   ├── fallback.ts            buildFallbackVerdict(rules, lang)
│   └── complaint.ts           buildComplaint(verdict, turns, now)
├── demo/
│   └── scenarios.ts           3 scenarios: transcripts, scripted answers, fallback verdicts
├── db/
│   ├── supabase.ts            createClient with service role (lazy singleton)
│   ├── repo.ts                Repo interface + SupabaseRepo
│   └── memoryRepo.ts          InMemoryRepo for tests
└── i18n/
    └── strings.ts             fixed prompts + UI strings (hi / hinglish / en)
```

## Route handler template: `lib/http/handler.ts`

```ts
export function withApi<T>(opts: {
  schema?: ZodSchema<T>;           // body schema (JSON routes)
  rateLimit?: boolean;             // default true for AI routes
  requireDevice?: boolean;         // default true
}, fn: (ctx: { req: Request; body: T; deviceId: string; requestId: string; log: Logger }) => Promise<Response>)
```
Responsibilities, in order:
1. Generate `requestId` (crypto.randomUUID) and start a timer.
2. Validate `x-device-id` (UUID v4) unless disabled.
3. Rate limit by `deviceId + ip` (`x-forwarded-for` first value).
4. Parse and validate the body with Zod → 400 `VALIDATION_ERROR` with `issues`.
5. Call `fn`; map `ApiError` → JSON envelope; unknown errors → 500 `INTERNAL` (log stack, never return it).
6. Log `{ requestId, route, status, ms, provider?, source? }` and set the `x-request-id` header.

## Module contracts

### `lib/voice/sarvamClient.ts`
```ts
sarvamFetch(path: '/speech-to-text' | '/text-to-speech', init: { body: BodyInit; json?: boolean; timeoutMs: number }): Promise<unknown>
```
- Base `https://api.sarvam.ai`, header `api-subscription-key`.
- Retry once after 300 ms on network error / 5xx / 429. Throw `ApiError('STT_FAILED'|'TTS_FAILED', 502, retryable)`.
- Treat 401/403 as a configuration error (log loudly, retryable=false).

### `lib/llm/client.ts`
```ts
chatJSON<T>(args: { system: string; user: string; schema: ZodSchema<T>; timeoutMs?: number; temperature?: number }): Promise<T>
```
- `POST ${LLM_BASE_URL}/chat/completions` with `model`, `messages`, `temperature`, `max_tokens: 500`, `response_format: { type: 'json_object' }`. If the provider rejects `response_format` (400), retry without it.
- Extract the first `{…}` block if the model wraps JSON in text. Validate; on failure retry once with a "valid JSON only" nudge. Throw `ApiError('LLM_FAILED')`.

### `lib/scam/analyzer.ts`
```ts
analyze(req: AnalyzeRequest): Promise<AnalyzeResponse>
```
1. If `req.demoScenarioId` → use the scenario's scripted context; on any failure return the scenario's fallback verdict (`source: 'demo_fallback'`).
2. `userText = req.turns.filter(user).map(text).join(' ')` → `rules = evaluateRules(userText)`.
3. Try the LLM (`chatJSON` with SYSTEM_PROMPT + `buildUserMessage(req, rules)`).
4. `applyPolicy(llmOut, rules, req)`:
   - enforce follow-up/correction limits and readback-before-verdict
   - `risk = max(llm, rules)`; confidence floor → medium
   - template the text if the risk changed; append the 1930 line to `say` and `ttsText`
   - attach `patternLabel`, `complaint` (if alreadyPaid), `ruleHits`
5. LLM failure → `fallback.buildFallbackVerdict(rules, lang)` with `source: 'rules'`. (Skip the confirm step in fallback mode.)

### `lib/env.ts`
```ts
const Env = z.object({
  SARVAM_API_KEY: z.string().min(10),
  SARVAM_STT_MODEL: z.string().default('saaras:v3'),
  SARVAM_TTS_MODEL: z.string().default('bulbul:v3'),
  SARVAM_TTS_SPEAKER: z.string().optional(),
  SARVAM_TTS_PACE: z.coerce.number().min(0.5).max(2).default(0.9),
  LLM_BASE_URL: z.string().url(),
  LLM_API_KEY: z.string().min(10),
  LLM_MODEL: z.string().min(1),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  RATE_LIMIT_PER_MIN: z.coerce.number().default(30),
  LOG_LEVEL: z.enum(['debug','info','warn','error']).default('info'),
});
let cached: z.infer<typeof Env> | null = null;
export function getEnv() {                     // lazy: validated on first request, not at build time
  if (!cached) cached = Env.parse(process.env); // throws a clear error listing missing vars
  return cached;
}
```
Tests use `vi.stubEnv` and reset the cache. CI and the Docker build set dummy values so `next build` passes; real values are read at runtime.

## Coding rules (backend)
- No `any`. Explicit return types on exported functions.
- Pure functions in `scam/*` (no I/O) so they are trivially unit-testable.
- I/O only in `voice/*`, `llm/*`, `db/*`. Inject dependencies into `analyzer` (`deps = { llm, now }`) for tests.
- Never log transcripts, phone numbers or LLM outputs at `info`. `debug` only, and debug is off in production.
