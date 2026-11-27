# Voice Pipeline

Recording → WAV → Sarvam STT → (analyze) → Sarvam TTS → playback. This file is the source of truth for anything audio.

> Before coding, verify the current request/response shapes at https://docs.sarvam.ai (or via the Sarvam docs MCP server `https://docs.sarvam.ai/_mcp/server`). Sarvam also publishes coding-agent skills: `npx skills add sarvamai/skills --skill speech-to-text` (and `text-to-speech`).

## 1. Recording (client): `hooks/useRecorder.ts`

```ts
type RecorderState = 'idle' | 'requesting' | 'recording' | 'processing';
interface RecorderResult { wav: Blob; durationMs: number; rms: number; }

useRecorder({ maxMs = 25_000, onLevel?: (0..1) => void }) => {
  state, start(): Promise<void>, stop(): Promise<RecorderResult>, cancel(): void, error
}
```

Implementation:
1. `navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })`.
2. `MediaRecorder` with the first supported mimeType of `['audio/webm;codecs=opus','audio/mp4','audio/webm']`.
3. In parallel, an `AnalyserNode` on the stream drives the level meter (`onLevel`, ~20 fps) and accumulates RMS.
4. Auto-stop at `maxMs`; show a countdown in the last 5 s.
5. On stop: `new Blob(chunks)` → `arrayBuffer()` → `AudioContext.decodeAudioData` → resample to 16 kHz mono with `OfflineAudioContext(1, duration*16000, 16000)` → encode PCM16 WAV (`lib/client/wav.ts`).
6. Always stop all tracks (`stream.getTracks().forEach(t => t.stop())`) to release the mic indicator.

**Client guard (FR-15):** if `durationMs < 1500` or `rms < 0.01`, don't upload; trigger the "didn't hear you" prompt.

### `lib/client/wav.ts`
```ts
export function encodeWav(samples: Float32Array, sampleRate = 16000): Blob
// 44-byte RIFF header, PCM 16-bit LE, mono. Clamp samples to [-1, 1].
export async function blobToWav16k(blob: Blob): Promise<{ wav: Blob; durationMs: number }>
```

## 2. Transcription (server): `lib/voice/stt.ts`

```
POST https://api.sarvam.ai/speech-to-text
Headers: api-subscription-key: $SARVAM_API_KEY
Body (multipart/form-data):
  file:          <audio.wav>
  model:         saaras:v3            (env SARVAM_STT_MODEL)
  mode:          codemix | transcribe (see table)
  language_code: hi-IN | en-IN | unknown   (unknown = auto-detect)
```

| App language | `mode` | `language_code` |
|--------------|--------|-----------------|
| `hinglish` | `codemix` | `unknown` (auto) |
| `hi` | `transcribe` | `hi-IN` |
| `en` | `transcribe` | `en-IN` |

- Read `transcript` and `language_code` from the response (verify field names against docs; map defensively).
- Timeout 15 s (AbortController); retry once on 5xx/network error; no retry on 4xx.
- **REST limit: 30 s audio.** The server rejects WAV longer than 29 s (`AUDIO_TOO_LONG`). Compute duration from WAV header bytes: `(bytes - 44) / (16000 * 2)`.
- Post-process: trim, collapse whitespace; if < 3 words → `{ transcript, unclear: true }`.

```ts
export async function transcribe(wav: Buffer, lang: AppLanguage): Promise<{ transcript: string; detectedLanguage: string | null; unclear: boolean }>
```

## 3. Analysis
See SCAM_ENGINE.md. Input = all turns; output = next step.

## 4. Speech synthesis (server): `lib/voice/tts.ts`

```
POST https://api.sarvam.ai/text-to-speech
Headers: api-subscription-key, Content-Type: application/json
Body: {
  "text": "<≤ 400 chars>",
  "target_language_code": "hi-IN" | "en-IN",
  "model": "bulbul:v3",              (env SARVAM_TTS_MODEL)
  "speaker": "<env SARVAM_TTS_SPEAKER>",   // must be valid for the chosen model
  "pace": 0.9,
  "speech_sample_rate": 22050
}
Response: base64 audio (field name per docs, typically an array like `audios[0]`)
```

- Language mapping: `hi` and `hinglish` → `hi-IN` (bulbul handles code-mixed text); `en` → `en-IN`.
- Text rules before TTS: strip emojis/markdown; write "1930" as "ek nau teen shunya" **only** in TTS text (keep digits on screen); format ₹ amounts as words ("pachaas hazaar rupaye") via `lib/voice/speakable.ts`.
- Cache: in-memory LRU (max 100 entries) keyed by `sha1(model+speaker+lang+text)`. Fixed prompts (retry, greeting, "didn't hear you") hit the cache. Pre-warm the 6 fixed prompts on first request.
- Timeout 10 s; one retry on 5xx.
- Return `{ audioBase64, mimeType: 'audio/wav' }`.

## 5. Playback (client): `hooks/useAudioPlayer.ts`

```ts
useAudioPlayer() => { play(base64, mime): Promise<void>, speakFallback(text, lang): Promise<void>, stop(), isPlaying }
```
- Use a single shared `HTMLAudioElement`; `play()` resolves on `ended`.
- **Autoplay unlock:** call `audio.play()` on a silent clip inside the first user tap (mic button) so later programmatic playback works on iOS/Android.
- Fallback: `speechSynthesis.speak(new SpeechSynthesisUtterance(text))` with `lang = 'hi-IN'`, `rate = 0.9`.
- While audio plays, the mic button is disabled and shows "Sun rahe hain…". A "Rokein" (stop) button is shown.

## 6. Noise, accents, mixed language, misheard input

| Situation | Detection | Response (spoken + on screen) |
|-----------|-----------|-------------------------------|
| Too short / silent | client: duration < 1.5 s or RMS < 0.01 | "Mujhe theek se sunai nahi diya. Phone ke paas aakar dobara boliye." |
| Very noisy | client: RMS high but STT returns < 3 words | Same prompt + "Shaant jagah par boliye" hint |
| Mixed Hindi-English | always `codemix` mode for Hinglish; LLM instructed to mirror language | Reply in the same mix |
| Regional accent/words | LLM prompt lists common Bundeli/Bhojpuri/Marathi-influenced terms; read-back confirmation | Confirm step catches errors |
| Misheard facts | `confirm` step reads back key facts | "nahi" → "Kaunsi baat galat hai? Sirf woh dobara boliye." |
| Numbers (amount, phone) | Extracted fields | Read back digit by digit: "nau aath saat…"; confirm before adding to the complaint |
| Yes/no detection | `lib/scam/intent.ts` regex first (haan, ha, ji, sahi, theek, yes, correct / nahi, na, galat, no, wrong), LLM if ambiguous | |
| Long story > 25 s | auto-stop + "Baaki baat agli baar boliye" | Next turn continues |

## 7. Fixed prompts (pre-cache for TTS)

| Key | Hindi/Hinglish text |
|-----|---------------------|
| `greeting` | "Namaste. Agar koi call ya message ajeeb lage, button dabakar mujhe bataiye." |
| `not_heard` | "Mujhe theek se sunai nahi diya. Phone ke paas aakar dobara boliye." |
| `network_slow` | "Network thoda dheema hai. Ek baar dobara boliye." |
| `correction` | "Kaunsi baat galat hai? Sirf woh dobara boliye." |
| `unsure_default` | "Main pakka nahi keh sakta. Paise bhejne se pehle parivaar se baat kijiye. Shak ho toh 1930 par call karein." |
| `paid_urgent` | "Ghabraiye mat. Abhi turant 1930 par call kijiye. Jitni jaldi call karenge, paise rukne ki ummeed utni zyada hai." |

English versions live in `lib/i18n/strings.ts` beside these. Each fixed prompt stores three forms: `display` (Roman Hinglish), `hi` (Devanagari, also used as TTS text) and `en`.

> **TTS pronunciation tip:** Bulbul pronounces Hindi far better from Devanagari than from Roman Hinglish. That's why the analyzer returns `ttsText` in Devanagari and the screen shows `say`. Test both on day 1 and keep whichever sounds better.
