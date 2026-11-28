# Decision Log

One line per decision: date · decision · why. Claude Code appends here whenever it resolves an ambiguity.

| Date | Decision | Why |
|------|----------|-----|
| 2026-11-27 | Single Next.js app for frontend + backend | One deploy for the live link, one Docker image, no CORS, fastest to build |
| 2026-11-27 | Client-side 16 kHz mono WAV encoding | Predictable input for Sarvam STT; fits the 30 s REST limit at 25 s max |
| 2026-11-27 | Rules can only raise risk | A scam must never be marked green because of an LLM miss |
| 2026-11-27 | wa.me and tel: links instead of messaging/telephony APIs | Zero setup and cost; works on every phone |
| 2026-11-27 | `ttsText` in Devanagari, `say` for display | Hindi voices pronounce Devanagari more naturally |
| 2026-11-27 | Brand palette Black #000000 · Burgundy #6D001A · White #FFFFFF (dark UI) replaces the blue/off-white tokens in UI_UX_SPEC §1 | Owner's brand theme; risk colours (red/amber/green) stay separate from the brand, always with icon + word, AA contrast on black |
| 2026-11-27 | Zod 4 instead of Zod 3 | Zod < 4.6.6 has a high-severity advisory (GHSA-mrhx-c7xc-m3w5) |
| 2026-11-27 | `overrides.postcss ^8.5.34` | Next 15 pins a PostCSS version with high-severity advisories; `npm audit` is now clean |
| 2026-11-27 | Node 24 in Docker and CI | Node 20 reached end-of-life in April 2026 |
| 2026-11-27 | Sarvam TTS body uses `language_code` and reads `audios[0]` | Verified against docs.sarvam.ai on 27 Nov (VOICE_PIPELINE showed `target_language_code`) |
| 2026-11-27 | Default language `hinglish` | Most specified copy is Roman Hinglish and the DB default is `hinglish`; Hindi and English one tap away |
| 2026-11-27 | Per-request CSP nonce in `middleware.ts` (pages render dynamically) | No `unsafe-inline` scripts; strongest practical XSS protection |
| 2026-11-27 | Three.js voice orb lazy-loaded (dynamic import), Lenis only on desktop pointers | Keeps home first-load JS at 166 KB (< 200 KB budget); native scroll on phones; both respect reduced motion |
| 2026-11-27 | Added `/about` story page | Judges and families get the why/how in one scroll; core flow stays one screen |
| 2026-11-27 | Family contacts mirrored to localStorage; saved locally when Supabase is down | Call/WhatsApp buttons keep working without the DB (NFR-03) |
| 2026-11-27 | `lib/scam/fallback.ts` and `verdict.ts` are pure (no `server-only`) | Demo fallback verdicts must also render client-side when offline (FR-82) |
| 2026-11-27 | `DELETE /api/family` implemented | DPDP "delete my data" without waiting for post-hackathon |
| 2026-11-27 | 4th demo scenario `already_paid` | Demonstrates the 1930 + complaint screen without a mic (E6) |
| 2026-11-27 | API tests stub `fetch` instead of MSW; no Husky | Fewer dependencies; CI enforces the same checks |
| 2026-11-27 | Provider config errors return 502 `*_FAILED` (retryable false), never 500 | Client falls back to browser speech / rules cleanly |
| 2026-11-27 | `docs/ROUND2_BRIEF.md` still empty, so no scope overrides applied | Fill it in; re-check scope against the judging criteria |
| 2026-11-27 | Desktop two-column home (intro + steps + 1930 card left, talk panel right) from 1024px; Tiro Devanagari Hindi serif for headlines | Desktop wasted space in a single phone column; an Indian print serif (Latin + Devanagari) gives calm authority and stays one extra font file |
| 2026-11-27 | Language switch in the top bar (inline on desktop, sheet on phones) | Users could only pick a language at first visit |
| 2026-11-27 | Groq as LLM (`openai/gpt-oss-120b`, reasoning low) and Groq Whisper `whisper-large-v3` as STT; Sarvam optional, each STT falls back to the other | Owner supplied a Groq key; one provider covers LLM + STT, ~1 s responses; fetch only, no groq-sdk |
| 2026-11-27 | Hinglish Whisper calls use `language=hi` + a Roman Hinglish prompt | Whisper has no Hinglish code; the rule engine already normalises Devanagari |
| 2026-11-27 | Free-tier 8K tokens/min: LLM 429 falls back to the rule engine (never low); eval gets `EVAL_DELAY_MS` / `EVAL_LIMIT` | Demo keeps working under rate limits; eval can run on a free key |
| 2026-11-28 | Product renamed AskFirst to Sentinel; "Pehle Poocho" kept as the Hindi tagline | Owner choice |
| 2026-11-28 | New mark: burgundy shield guarding a white voice waveform (lib/brandMark.ts shared by logo, favicon, PWA icons) | One geometry source; reads at 16 px; says "guard" and "voice" at once |
| 2026-11-28 | Self-host fonts with Fontsource instead of `next/font/google` | Google Fonts sometimes returns extension-less font URLs that crash the next/font loader (Vercel and CI builds failed); bundling also removes a third-party request |
| 2026-11-28 | `engines.node` pinned to `24.x` | Matches Docker and CI; stops Vercel auto-upgrading Node majors |
| 2026-11-28 | STT auto-detects the spoken language (Sarvam `unknown`, Whisper without `language`); Urdu-script or off-language Whisper results retried once with the app language forced; silence hallucinations dropped | Forcing Hindi garbled English speech; older users switch languages mid-call |
| 2026-11-28 | Conversation follows the spoken language across English vs Hindi/Hinglish (not Hindi vs Hinglish) | Answers in the language the person actually speaks |
| 2026-11-28 | Sarvam TTS speaker defaults to female `priya`; browser fallback ranks natural female voices and speaks sentence by sentence; with no Hindi voice it reads the Roman text with an English voice | bulbul:v3 default `shubh` is male; the first `hi-IN` browser voice on Windows is robotic |
| 2026-11-28 | Native Android/iOS apps with Capacitor 8 that load the live web app (server.url) | Keys stay server-only; one codebase; mic, dialer and WhatsApp work through the WebView |
| 2026-11-28 | Android APK built in GitHub Actions (debug-signed, installable) | No Android SDK on the dev machine; reproducible for judges |
| 2026-11-28 | Native app bundles its own UI (Next static export, `NEXT_PUBLIC_TARGET=mobile`) and calls the live API; CORS allow-list for the app origins only | A real app instead of a website wrapper; keys stay on the server |
| 2026-11-28 | In the app, speech uses the phone recogniser and voice (Google / Apple, hi-IN or en-IN) | Far clearer Hindi and Hinglish than WebView audio; Android WebView has no speech synthesis |
| 2026-11-28 | Android guard: on-device SMS scoring (Java FraudScorer), call-screening role for unknown-caller warnings, overlay card, notifications; native notification text lives in GuardText.java | No third-party app can hear call audio or read SMS on iOS; message text never leaves the phone; notifications show while the web UI is closed |
