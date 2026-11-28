import type { AppLanguage, DemoScenarioId, Turn, TurnStep } from '@/lib/schemas/common';
import type { AnalyzeRequestInput, AnalyzeResponse, VerdictResponse } from '@/lib/schemas/analyze';

/** Conversation state machine (TRD §3). Pure reducer; side effects live in useConversation. */

export type Phase =
  'idle' | 'recording' | 'transcribing' | 'analyzing' | 'awaiting_answer' | 'verdict' | 'paid' | 'error';

export interface Spoken {
  say: string;
  tts: string;
}

export interface ConvState {
  phase: Phase;
  checkId: string;
  language: AppLanguage;
  turns: Turn[];
  /** Indexes of user turns injected by a demo scenario (shown with a "Sample" tag). */
  sampleTurns: number[];
  lastStep: TurnStep | null;
  followUpsAsked: number;
  correctionsAsked: number;
  readbackConfirmed: boolean;
  result: VerdictResponse | null;
  lastSpoken: Spoken | null;
  error: { code: string; retryable: boolean } | null;
  demoScenarioId: DemoScenarioId | null;
  startedAt: number;
  savedCheckId: string | null;
  familyAlerted: boolean;
  helpful: boolean | null;
}

export type Action =
  | {
      type: 'RESET';
      checkId: string;
      language: AppLanguage;
      demoScenarioId?: DemoScenarioId | null;
      now: number;
    }
  | { type: 'SET_LANGUAGE'; language: AppLanguage }
  | { type: 'START_RECORDING' }
  | { type: 'CANCEL_RECORDING' }
  | { type: 'TRANSCRIBING' }
  | { type: 'USER_TEXT'; text: string; sample?: boolean; confirmed?: boolean }
  | { type: 'CORRECTION'; text: string; sample?: boolean; prompt: Spoken }
  | { type: 'UNCLEAR'; prompt: Spoken }
  | { type: 'ANALYZED'; res: AnalyzeResponse }
  | { type: 'OPEN_PAID' }
  | { type: 'CLOSE_PAID' }
  | { type: 'ERROR'; code: string; retryable: boolean }
  | { type: 'CHECK_SAVED'; id: string }
  | { type: 'FAMILY_ALERTED' }
  | { type: 'FEEDBACK'; helpful: boolean };

export function initialState(checkId: string, language: AppLanguage, now = 0): ConvState {
  return {
    phase: 'idle',
    checkId,
    language,
    turns: [],
    sampleTurns: [],
    lastStep: null,
    followUpsAsked: 0,
    correctionsAsked: 0,
    readbackConfirmed: false,
    result: null,
    lastSpoken: null,
    error: null,
    demoScenarioId: null,
    startedAt: now,
    savedCheckId: null,
    familyAlerted: false,
    helpful: null,
  };
}

const MAX_TEXT = 1000;
const clip = (s: string): string => s.trim().slice(0, MAX_TEXT);

function addUser(s: ConvState, text: string, sample?: boolean): Pick<ConvState, 'turns' | 'sampleTurns'> {
  const turns = [...s.turns, { role: 'user' as const, text: clip(text) }];
  return { turns, sampleTurns: sample ? [...s.sampleTurns, turns.length - 1] : s.sampleTurns };
}

/** Where to go when nothing new was understood. */
function restingPhase(s: ConvState): Phase {
  return s.turns.length > 0 ? 'awaiting_answer' : 'idle';
}

export function reducer(s: ConvState, a: Action): ConvState {
  switch (a.type) {
    case 'RESET':
      return { ...initialState(a.checkId, a.language, a.now), demoScenarioId: a.demoScenarioId ?? null };
    case 'SET_LANGUAGE':
      return { ...s, language: a.language };
    case 'START_RECORDING':
      return { ...s, phase: 'recording', error: null };
    case 'CANCEL_RECORDING':
      return { ...s, phase: restingPhase(s) };
    case 'TRANSCRIBING':
      return { ...s, phase: 'transcribing' };
    case 'USER_TEXT':
      return {
        ...s,
        ...addUser(s, a.text, a.sample),
        readbackConfirmed: a.confirmed ?? s.readbackConfirmed,
        phase: 'analyzing',
        error: null,
      };
    case 'CORRECTION': {
      const u = addUser(s, a.text, a.sample);
      return {
        ...s,
        ...u,
        turns: [...u.turns, { role: 'assistant', text: clip(a.prompt.say), step: 'correction' }],
        correctionsAsked: s.correctionsAsked + 1,
        readbackConfirmed: false,
        lastStep: 'correction',
        lastSpoken: a.prompt,
        phase: 'awaiting_answer',
      };
    }
    case 'UNCLEAR':
      return { ...s, lastSpoken: a.prompt, phase: restingPhase(s) };
    case 'ANALYZED': {
      const r = a.res;
      const turns: Turn[] = [...s.turns, { role: 'assistant', text: clip(r.say), step: r.step }];
      const spoken = { say: r.say, tts: r.ttsText };
      if (r.step === 'verdict') {
        return { ...s, turns, lastStep: 'verdict', lastSpoken: spoken, result: r, phase: 'verdict' };
      }
      return {
        ...s,
        turns,
        lastStep: r.step,
        lastSpoken: spoken,
        followUpsAsked: r.step === 'follow_up' ? r.followUpsAsked : s.followUpsAsked,
        phase: 'awaiting_answer',
      };
    }
    case 'OPEN_PAID':
      return s.result ? { ...s, phase: 'paid' } : s;
    case 'CLOSE_PAID':
      return s.result ? { ...s, phase: 'verdict' } : s;
    case 'ERROR':
      return { ...s, phase: 'error', error: { code: a.code, retryable: a.retryable } };
    case 'CHECK_SAVED':
      return { ...s, savedCheckId: a.id };
    case 'FAMILY_ALERTED':
      return { ...s, familyAlerted: true };
    case 'FEEDBACK':
      return { ...s, helpful: a.helpful };
    default:
      return s;
  }
}

/** Server accepts at most 12 turns: keep the opening story plus the most recent turns. */
export function trimTurns(turns: Turn[], max = 12): Turn[] {
  if (turns.length <= max) return turns;
  const first = turns[0];
  const tail = turns.slice(-(max - 1));
  return first ? [first, ...tail] : tail;
}

export function buildAnalyzeRequest(s: ConvState): AnalyzeRequestInput {
  return {
    checkId: s.checkId,
    language: s.language,
    turns: trimTurns(s.turns),
    followUpsAsked: s.followUpsAsked,
    correctionsAsked: s.correctionsAsked,
    readbackConfirmed: s.readbackConfirmed,
    demoScenarioId: s.demoScenarioId,
  };
}
