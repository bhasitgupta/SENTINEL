'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppLanguage, DemoScenarioId } from '@/lib/schemas/common';
import type { AnalyzeResponse, VerdictResponse } from '@/lib/schemas/analyze';
import { api, ClientApiError } from '@/lib/client/api';
import {
  buildAnalyzeRequest,
  initialState,
  reducer,
  type Action,
  type ConvState,
  type Spoken,
} from '@/lib/client/conversation';
import { classifyYesNo } from '@/lib/scam/intent';
import { getScenario, getScenarioFallback } from '@/lib/demo/scenarios';
import { FIXED_PROMPTS, ttsForm, type FixedPromptKey } from '@/lib/i18n/prompts';
import { t } from '@/lib/i18n/strings';
import { MAX_CORRECTIONS } from '@/lib/scam/constants';
import { useAudioPlayer } from './useAudioPlayer';
import { languageToFollow } from '@/lib/voice/spokenLanguage';
import {
  isNativeApp,
  listenOnce,
  NativeVoiceUnavailable,
  speakNative,
  stopListening,
  stopSpeakingNative,
} from '@/lib/native/voice';
import { RecorderFailure, useRecorder, type RecorderResult, type RecorderState } from './useRecorder';

const MIN_MS = 1500;
const MIN_RMS = 0.01;
const DEMO_ANSWER_DELAY = 1200;

export interface Conversation {
  state: ConvState;
  live: string;
  isSpeaking: boolean;
  recorderState: RecorderState;
  elapsedMs: number;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  cancelRecording: () => void;
  submitText: (text: string) => void;
  confirmYes: () => void;
  confirmNo: () => void;
  startDemo: (id: DemoScenarioId) => void;
  replay: () => void;
  stopSpeaking: () => void;
  retry: () => void;
  reset: () => void;
  openPaid: () => void;
  closePaid: () => void;
  markFamilyAlerted: () => void;
  sendFeedback: (helpful: boolean) => void;
}

function errorCode(e: unknown): { code: string; retryable: boolean } {
  if (e instanceof ClientApiError) return { code: e.code, retryable: e.retryable || e.code === 'NETWORK' };
  return { code: 'INTERNAL', retryable: true };
}

/** Orchestrates talk → transcript → analyze → speak (FRONTEND_STRUCTURE: useConversation). */
/**
 * @param language     the app language chosen by the user
 * @param onLanguage   called when the person speaks a different language (English vs Hindi/Hinglish),
 *                     so the answer, the voice and the screen follow what they actually speak
 */
export function useConversation(language: AppLanguage, onLanguage?: (l: AppLanguage) => void): Conversation {
  const player = useAudioPlayer();
  const [state, setState] = useState<ConvState>(() =>
    initialState('00000000-0000-4000-8000-000000000000', language),
  );
  const ref = useRef(state);
  const gen = useRef(0);
  const retryRef = useRef<(() => void) | null>(null);
  const demoTimer = useRef<number | null>(null);
  const [live, setLive] = useState('');
  const onLanguageRef = useRef(onLanguage);
  onLanguageRef.current = onLanguage;
  // Native app: phone speech recogniser + phone voice (see lib/native/voice.ts).
  const [nativeSpeaking, setNativeSpeaking] = useState(false);
  const nativeListening = useRef(false);
  const nativeToken = useRef(0);
  const nativeListenBroken = useRef(false);

  const dispatch = useCallback((a: Action): void => {
    ref.current = reducer(ref.current, a);
    setState(ref.current);
  }, []);

  const fixed = useCallback(
    (key: FixedPromptKey): Spoken => ({
      say: FIXED_PROMPTS[key][ref.current.language],
      tts: ttsForm(FIXED_PROMPTS[key], ref.current.language),
    }),
    [],
  );

  const speak = useCallback(
    async (s: Spoken): Promise<void> => {
      setLive(s.say);
      const lang = ref.current.language;
      if (isNativeApp()) {
        // The phone's own voice: natural, instant and works offline.
        player.stop();
        setNativeSpeaking(true);
        try {
          await speakNative(s.tts, lang);
        } catch {
          /* no voice installed: the text is on screen */
        } finally {
          setNativeSpeaking(false);
        }
        return;
      }
      try {
        const r = await api.speak(s.tts, lang);
        await player.play(r.audioBase64, r.mimeType);
      } catch {
        await player.speakFallback(s.tts, lang, s.say).catch(() => undefined);
      }
    },
    [player],
  );

  const saveCheck = useCallback(
    (res: VerdictResponse): void => {
      const s = ref.current;
      void api
        .saveCheck({
          checkId: s.checkId,
          language: s.language,
          pattern: res.verdict.pattern,
          risk: res.verdict.risk,
          alreadyPaid: res.verdict.alreadyPaid,
          familyAlerted: false,
          summary: res.verdict.summary,
          source: res.source,
          turnCount: s.turns.length,
          latencyMs: s.startedAt ? Math.min(600_000, Date.now() - s.startedAt) : undefined,
        })
        .then((r) => dispatch({ type: 'CHECK_SAVED', id: r.id }))
        .catch(() => undefined); // history is optional (NFR-03)
    },
    [dispatch],
  );

  // Forward refs break the mutual recursion between analyze → demo auto-answer → handleUserText.
  const handleUserTextRef = useRef<(text: string, sample?: boolean) => void>(() => undefined);

  const runAnalyze = useCallback(async (): Promise<void> => {
    const g = gen.current;
    const s = ref.current;
    let res: AnalyzeResponse;
    try {
      res = await api.analyze(buildAnalyzeRequest(s));
    } catch (e) {
      if (g !== gen.current) return;
      if (s.demoScenarioId) {
        res = getScenarioFallback(s.demoScenarioId, s.language, s.turns, new Date());
      } else {
        retryRef.current = () => void runAnalyze();
        dispatch({ type: 'ERROR', ...errorCode(e) });
        return;
      }
    }
    if (g !== gen.current) return;
    dispatch({ type: 'ANALYZED', res });

    if (res.step === 'verdict') {
      saveCheck(res);
      if (res.verdict.risk === 'high') navigator.vibrate?.(300);
    }
    await speak({ say: res.say, tts: res.ttsText });
    if (g !== gen.current) return;

    if (res.step === 'verdict' && res.verdict.alreadyPaid) {
      dispatch({ type: 'OPEN_PAID' });
      await speak(fixed('paid_urgent'));
      return;
    }
    const cur = ref.current;
    if (res.step !== 'verdict' && cur.demoScenarioId) {
      const sc = getScenario(cur.demoScenarioId);
      const answer =
        res.step === 'confirm'
          ? sc.confirmAnswer[cur.language]
          : (sc.followUpAnswers[Math.max(0, cur.followUpsAsked - 1)] ??
              sc.followUpAnswers.at(-1) ??
              sc.confirmAnswer)[cur.language];
      demoTimer.current = window.setTimeout(() => {
        if (g === gen.current) handleUserTextRef.current(answer, true);
      }, DEMO_ANSWER_DELAY);
    }
  }, [dispatch, fixed, saveCheck, speak]);

  const handleUserText = useCallback(
    (text: string, sample = false): void => {
      const clean = text.trim();
      if (!clean) return;
      const s = ref.current;
      if (s.lastStep === 'confirm') {
        const intent = classifyYesNo(clean);
        if (intent === 'yes') {
          dispatch({ type: 'USER_TEXT', text: clean, sample, confirmed: true });
          void runAnalyze();
          return;
        }
        if (intent === 'no' && s.correctionsAsked < MAX_CORRECTIONS) {
          const prompt = fixed('correction');
          dispatch({ type: 'CORRECTION', text: clean, sample, prompt });
          void speak(prompt);
          return;
        }
      }
      dispatch({ type: 'USER_TEXT', text: clean, sample });
      void runAnalyze();
    },
    [dispatch, fixed, runAnalyze, speak],
  );
  handleUserTextRef.current = handleUserText;

  const unclear = useCallback((): void => {
    const prompt = fixed('not_heard');
    dispatch({ type: 'UNCLEAR', prompt });
    void speak(prompt);
  }, [dispatch, fixed, speak]);

  const handleRecording = useCallback(
    async (r: RecorderResult | null): Promise<void> => {
      const g = gen.current;
      if (!r || r.durationMs < MIN_MS || r.rms < MIN_RMS) {
        unclear();
        return;
      }
      dispatch({ type: 'TRANSCRIBING' });
      try {
        const tr = await api.transcribe(r.wav, ref.current.language);
        if (g !== gen.current) return;
        if (tr.unclear || !tr.transcript) {
          unclear();
          return;
        }
        const follow = languageToFollow(ref.current.language, tr.spokenLanguage);
        if (follow) {
          dispatch({ type: 'SET_LANGUAGE', language: follow });
          onLanguageRef.current?.(follow);
        }
        handleUserText(tr.transcript);
      } catch (e) {
        if (g !== gen.current) return;
        const err = errorCode(e);
        if (err.code === 'AUDIO_TOO_SHORT') {
          unclear();
          return;
        }
        retryRef.current = () => void handleRecording(r);
        dispatch({ type: 'ERROR', ...err });
        void speak(fixed('network_slow'));
      }
    },
    [dispatch, fixed, handleUserText, speak, unclear],
  );

  const recorder = useRecorder({ maxMs: 25_000, onAutoStop: (r) => void handleRecording(r) });

  const reset = useCallback(
    (demoScenarioId: DemoScenarioId | null = null): void => {
      gen.current += 1;
      if (demoTimer.current !== null) window.clearTimeout(demoTimer.current);
      retryRef.current = null;
      player.stop();
      recorder.cancel();
      setLive('');
      dispatch({
        type: 'RESET',
        checkId: crypto.randomUUID(),
        language: ref.current.language,
        demoScenarioId,
        now: Date.now(),
      });
    },
    [dispatch, player, recorder],
  );

  useEffect(() => {
    reset();
    // run once on mount to get a real checkId and start time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    dispatch({ type: 'SET_LANGUAGE', language });
  }, [dispatch, language]);

  const startRecording = useCallback(async (): Promise<void> => {
    player.unlock();
    player.stop();
    void stopSpeakingNative();
    if (isNativeApp() && !nativeListenBroken.current) {
      const token = ++nativeToken.current;
      nativeListening.current = true;
      dispatch({ type: 'START_RECORDING' });
      try {
        const text = await listenOnce(ref.current.language);
        nativeListening.current = false;
        if (token !== nativeToken.current) return;
        if (!text) unclear();
        else {
          dispatch({ type: 'TRANSCRIBING' });
          handleUserText(text);
        }
        return;
      } catch (e) {
        nativeListening.current = false;
        if (token !== nativeToken.current) return;
        if (!(e instanceof NativeVoiceUnavailable)) {
          unclear();
          return;
        }
        // No phone recogniser or permission refused: record audio and use the server instead.
        nativeListenBroken.current = true;
        dispatch({ type: 'CANCEL_RECORDING' });
      }
    }
    try {
      await recorder.start();
      dispatch({ type: 'START_RECORDING' });
    } catch (e) {
      const kind = e instanceof RecorderFailure ? e.kind : 'failed';
      dispatch({ type: 'ERROR', code: `MIC_${kind.toUpperCase()}`, retryable: false });
    }
  }, [dispatch, handleUserText, player, recorder, unclear]);

  const stopRecording = useCallback(async (): Promise<void> => {
    if (nativeListening.current) {
      await stopListening(); // the pending listenOnce() resolves with what was heard
      return;
    }
    const r = await recorder.stop();
    await handleRecording(r);
  }, [handleRecording, recorder]);

  return {
    state,
    live,
    isSpeaking: player.isPlaying || nativeSpeaking,
    recorderState: recorder.state,
    elapsedMs: recorder.elapsedMs,
    startRecording,
    stopRecording,
    cancelRecording: () => {
      if (nativeListening.current) {
        nativeToken.current += 1;
        nativeListening.current = false;
        void stopListening();
      }
      recorder.cancel();
      dispatch({ type: 'CANCEL_RECORDING' });
    },
    submitText: (text) => {
      player.unlock();
      handleUserText(text);
    },
    confirmYes: () => handleUserText(t(ref.current.language).confirmYes),
    confirmNo: () => handleUserText(t(ref.current.language).confirmNo),
    startDemo: (id) => {
      player.unlock();
      reset(id);
      handleUserText(getScenario(id).transcript[ref.current.language], true);
    },
    replay: () => {
      if (ref.current.lastSpoken) void speak(ref.current.lastSpoken);
    },
    stopSpeaking: () => {
      player.stop();
      void stopSpeakingNative();
    },
    retry: () => {
      const f = retryRef.current;
      retryRef.current = null;
      if (f) f();
      else reset();
    },
    reset: () => reset(),
    openPaid: () => {
      dispatch({ type: 'OPEN_PAID' });
      void speak(fixed('paid_urgent'));
    },
    closePaid: () => {
      player.stop();
      dispatch({ type: 'CLOSE_PAID' });
    },
    markFamilyAlerted: () => {
      dispatch({ type: 'FAMILY_ALERTED' });
      const id = ref.current.savedCheckId;
      if (id) void api.updateCheck(id, { familyAlerted: true }).catch(() => undefined);
    },
    sendFeedback: (helpful) => {
      dispatch({ type: 'FEEDBACK', helpful });
      const id = ref.current.savedCheckId;
      if (id) void api.updateCheck(id, { helpful }).catch(() => undefined);
    },
  };
}
