# Frontend Structure

Next.js App Router, React 19 client components for the interactive flow, Tailwind for styles. Mobile-first, designed for a 360 × 800 Android screen.

## Folder layout

```
app/
├── layout.tsx                 <html lang="hi">, fonts (Noto Sans + Noto Sans Devanagari), viewport, manifest link
├── globals.css                Tailwind + design tokens (CSS variables)
├── page.tsx                   Home = Talk flow (renders <TalkFlow/>)
├── family/page.tsx            Family setup + history
├── privacy/page.tsx           Plain-language privacy note (hi + en)
├── manifest.ts                PWA manifest (name, icons, theme color, display: standalone)
└── icon.png / apple-icon.png

components/
├── talk/
│   ├── TalkFlow.tsx           Orchestrates the screens from useConversation state
│   ├── MicButton.tsx          Giant round button (idle / recording / disabled / speaking states)
│   ├── LevelRing.tsx          Pulsing ring driven by mic level
│   ├── Countdown.tsx          Last-5-seconds countdown
│   ├── TranscriptBubble.tsx   "Aapne kaha:" + transcript (large text)
│   ├── AssistantBubble.tsx    Spoken question / read-back + replay button
│   ├── ConfirmButtons.tsx     Big "Haan, sahi hai" / "Nahi, galat" (tap alternative to voice)
│   ├── VerdictCard.tsx        Red / amber / green card, icon, pattern label, text, one action
│   ├── VerdictActions.tsx     Call family · Alert family (WhatsApp) · I already paid
│   ├── PaidScreen.tsx         Call 1930 · complaint summary · copy · open portal
│   ├── FeedbackPrompt.tsx     "Kya yeh madadgaar tha?" 👍 👎
│   ├── ErrorPanel.tsx         Friendly error + retry + keyboard option
│   └── KeyboardFallback.tsx   Text area → same analyze flow
├── onboarding/
│   ├── ConsentSheet.tsx       First-visit consent (FR-01)
│   └── LanguagePicker.tsx     हिन्दी · Hinglish · English segmented control
├── demo/
│   └── SampleSheet.tsx        3 scenario cards (FR-80)
├── family/
│   ├── FamilyForm.tsx         Name, language, up to 3 contacts, validation
│   ├── ContactRow.tsx
│   └── CheckHistory.tsx       List with risk chips
└── ui/                        Button, BigButton, Card, Chip, Sheet, Spinner, Toast (no external UI lib needed)

hooks/
├── useConversation.ts         useReducer state machine (TRD §3) + side effects
├── useRecorder.ts             mic → WAV (VOICE_PIPELINE §1)
├── useAudioPlayer.ts          playback + fallback + autoplay unlock
├── useDeviceId.ts             create/read UUID (localStorage + cookie)
├── useLanguage.ts             persisted language preference
└── useFamily.ts               fetch/cache family contacts (SWR-style, simple)

lib/client/
├── api.ts                     typed fetch helpers (API_SPEC)
├── wav.ts                     encodeWav, blobToWav16k
├── whatsapp.ts                buildFamilyAlertUrl(contact, verdict, lang)
└── format.ts                  ₹ formatting, relative time ("2 ghante pehle")
```

## State machine: `hooks/useConversation.ts`

```ts
type Phase = 'idle' | 'recording' | 'transcribing' | 'analyzing' | 'speaking'
           | 'awaiting_answer' | 'verdict' | 'paid' | 'error';

interface ConvState {
  phase: Phase;
  checkId: string;
  language: AppLanguage;
  turns: Turn[];
  lastStep: 'follow_up' | 'confirm' | 'verdict' | null;
  followUpsAsked: number;
  correctionsAsked: number;
  readbackConfirmed: boolean;
  verdict?: Verdict;
  complaint?: Complaint;
  error?: { code: string; retryable: boolean };
  demoScenarioId?: string;
  startedAt: number;
}

type Action =
  | { type: 'START_RECORDING' } | { type: 'STOP_RECORDING' }
  | { type: 'TRANSCRIBED'; text: string } | { type: 'UNCLEAR' }
  | { type: 'ANALYZED'; res: AnalyzeResponse }
  | { type: 'SPEECH_DONE' } | { type: 'CONFIRM_YES' } | { type: 'CONFIRM_NO' }
  | { type: 'OPEN_PAID' } | { type: 'ERROR'; error } | { type: 'RESET' } | { type: 'START_DEMO'; id };
```

Effects (in the hook, not the reducer):
- `transcribing` → `api.transcribe` → if `unclear`, speak `not_heard` and go to `idle`/`awaiting_answer`.
- After `TRANSCRIBED`: if `lastStep === 'confirm'`, run `classifyYesNo` (shared pure function from `lib/scam/intent.ts`, which has no server-only import) → yes: set `readbackConfirmed = true` then analyze; no: speak `correction`, `correctionsAsked++`, wait for the answer; unknown: append as info and analyze.
- `analyzing` → `api.analyze` → `speaking` (play `ttsText` via `/api/speak`) → `SPEECH_DONE` → `awaiting_answer` (follow_up/confirm) or `verdict`.
- On verdict: `api.saveCheck` (fire-and-forget); if `alreadyPaid`, go to `paid` after speech.
- Demo: `START_DEMO` injects the scenario's first transcript; when the app asks a follow-up/confirm, it auto-answers with the scenario's scripted reply after 1.2 s, showing the reply as a user bubble (labelled "Sample").

## Screen map

| Phase | Main visual | Primary action | Secondary |
|-------|-------------|----------------|-----------|
| idle (first) | ConsentSheet | Theek hai | Privacy link |
| idle | MicButton + "Bataiye, kya hua?" | Tap mic | Sample sunein · ⌨️ · Family |
| recording | LevelRing + "Sun raha hoon…" + countdown | Tap to stop | Cancel |
| transcribing / analyzing | Spinner + "Samajh raha hoon…" | none | none |
| speaking | AssistantBubble (text) | Rokein | Dobara sunein |
| awaiting_answer (follow_up) | Question + MicButton | Tap mic | ⌨️ |
| awaiting_answer (confirm) | Read-back + ConfirmButtons + MicButton | Haan / Nahi / speak | |
| verdict | VerdictCard + VerdictActions | Call family | Alert family · I already paid · Nayi jaanch |
| paid | PaidScreen | Call 1930 | Copy · Open portal |
| error | ErrorPanel | Dobara koshish | ⌨️ · Sample |

## Rules (frontend)
- All interactive pieces are client components (`'use client'`); pages stay thin.
- No UI library. Tailwind + small `ui/` primitives keep the bundle under 200 KB.
- Every string comes from `lib/i18n/strings.ts`; no hardcoded copy in components.
- `aria-live="polite"` region mirrors every spoken message. Focus moves to the verdict heading on verdict.
- Respect `prefers-reduced-motion` (no pulsing ring, use a static level bar).
- The mic button is always in the thumb zone (bottom-center, 40% from the bottom on tall screens).
- Unlock audio playback on the first mic tap (VOICE_PIPELINE §5).
