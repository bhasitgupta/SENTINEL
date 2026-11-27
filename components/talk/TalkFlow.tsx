'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { useConversation } from '@/hooks/useConversation';
import { useFamily } from '@/hooks/useFamily';
import { fmt } from '@/lib/i18n/strings';
import { VoiceOrb, type OrbMode } from '@/components/visual/VoiceOrb';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Misc';
import { MicButton, type MicVisual } from './MicButton';
import { AssistantBubble, TranscriptBubble } from './Bubbles';
import { ConfirmButtons } from './ConfirmButtons';
import { VerdictCard } from './VerdictCard';
import { FeedbackPrompt, VerdictActions } from './VerdictActions';
import { PaidScreen } from './PaidScreen';
import { ErrorPanel } from './ErrorPanel';
import { KeyboardSheet, SampleSheet } from './Sheets';

const MAX_MS = 25_000;

/** Home screen: orchestrates every talk-flow screen from the conversation state (S1–S6). */
export function TalkFlow(): ReactNode {
  const { lang, s } = useApp();
  const c = useConversation(lang);
  const { family } = useFamily();
  const [sheet, setSheet] = useState<'none' | 'keyboard' | 'sample'>('none');
  const endRef = useRef<HTMLDivElement>(null);
  const { state, isSpeaking } = c;
  const { phase, turns, result } = state;

  useEffect(() => {
    if (turns.length === 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    endRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'end' });
  }, [turns.length, phase]);

  const busy = phase === 'transcribing' || phase === 'analyzing';
  const recording = phase === 'recording';
  const showMic = phase !== 'verdict' && phase !== 'paid';
  const micVisual: MicVisual = recording ? 'recording' : busy || isSpeaking || c.recorderState !== 'idle' ? 'busy' : 'idle';
  const micLabel = recording
    ? s.micStop
    : busy
      ? s.micThinking
      : isSpeaking
        ? s.micBusy
        : turns.length > 0
          ? s.micAnswer
          : s.micIdle;
  const remaining = Math.ceil((MAX_MS - c.elapsedMs) / 1000);
  const micHint = recording
    ? c.elapsedMs >= MAX_MS - 5000
      ? fmt(s.secondsLeft, { n: Math.max(0, remaining) })
      : s.micRecording
    : undefined;

  const orbMode: OrbMode = result
    ? result.verdict.risk
    : recording
      ? 'listening'
      : busy
        ? 'thinking'
        : isSpeaking
          ? 'speaking'
          : 'idle';

  const lastAssistantIdx = turns.map((t) => t.role).lastIndexOf('assistant');
  const awaitingConfirm = phase === 'awaiting_answer' && state.lastStep === 'confirm';

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-4 pb-6">
      <p className="sr-only" aria-live="polite" role="status">
        {c.live}
      </p>

      {turns.length === 0 && phase !== 'error' ? (
        <div className="mt-2 text-center">
          <h1 className="text-[1.8rem] leading-tight font-extrabold tracking-tight text-balance">{s.homeHeading}</h1>
          <p className="mt-2 text-lg text-ink-muted">{s.homeSub}</p>
        </div>
      ) : null}

      {phase === 'paid' && result ? (
        <div className="mt-2">
          <PaidScreen verdict={result.verdict} complaint={result.complaint} turns={turns} s={s} onBack={c.closePaid} />
        </div>
      ) : (
        <>
          {turns.length > 0 ? (
            <ol className="mt-2 flex flex-col gap-4" aria-label={s.youSaid}>
              {turns.map((t, i) => {
                if (t.role === 'assistant' && t.step === 'verdict') return null;
                return (
                  <li key={i} className="flex flex-col">
                    {t.role === 'user' ? (
                      <TranscriptBubble
                        label={s.youSaid}
                        text={t.text}
                        sampleTag={state.sampleTurns.includes(i) ? s.sampleTag : undefined}
                      />
                    ) : (
                      <AssistantBubble
                        text={t.text}
                        name={s.assistant}
                        replayLabel={s.replay}
                        stopLabel={s.stop}
                        speaking={isSpeaking && i === lastAssistantIdx}
                        onReplay={i === lastAssistantIdx ? c.replay : undefined}
                        onStop={i === lastAssistantIdx ? c.stopSpeaking : undefined}
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          ) : null}

          {phase === 'idle' && state.lastSpoken && turns.length === 0 ? (
            <div className="mt-4">
              <AssistantBubble text={state.lastSpoken.say} name={s.assistant} replayLabel={s.replay} stopLabel={s.stop} />
            </div>
          ) : null}

          {busy ? (
            <div className="mt-6">
              <Spinner label={phase === 'transcribing' ? s.transcribing : s.micThinking} />
            </div>
          ) : null}

          {phase === 'error' && state.error ? (
            <div className="mt-4">
              <ErrorPanel
                code={state.error.code}
                s={s}
                onRetry={c.retry}
                onKeyboard={() => setSheet('keyboard')}
                onSample={() => setSheet('sample')}
              />
            </div>
          ) : null}

          {awaitingConfirm ? (
            <div className="mt-5">
              <ConfirmButtons
                yesLabel={s.confirmYes}
                noLabel={s.confirmNo}
                hint={s.orSpeak}
                onYes={c.confirmYes}
                onNo={c.confirmNo}
                disabled={state.demoScenarioId !== null}
              />
            </div>
          ) : null}

          {phase === 'verdict' && result ? (
            <div className="mt-5 flex flex-col gap-4">
              <VerdictCard verdict={result.verdict} lang={lang} s={s} />
              {isSpeaking ? (
                <Button variant="ghost" icon="stop" onClick={c.stopSpeaking}>
                  {s.stop}
                </Button>
              ) : (
                <Button variant="ghost" icon="speaker" onClick={c.replay}>
                  {s.replay}
                </Button>
              )}
              <VerdictActions
                verdict={result.verdict}
                family={family}
                lang={lang}
                s={s}
                familyAlerted={state.familyAlerted}
                onAlerted={c.markFamilyAlerted}
                onPaid={c.openPaid}
              />
              <FeedbackPrompt s={s} value={state.helpful} onAnswer={c.sendFeedback} />
              <Button variant="outline" size="lg" icon="plus" onClick={c.reset}>
                {s.newCheck}
              </Button>
            </div>
          ) : null}

          {showMic ? (
            <div className="relative mt-auto flex flex-col items-center pt-8">
              <div className="relative grid place-items-center">
                <VoiceOrb mode={orbMode} className="absolute top-1/2 left-1/2 size-[min(19rem,100vw)] -translate-x-1/2 -translate-y-[58%]" />
                <div className="relative">
                  <MicButton
                    visual={micVisual}
                    label={micLabel}
                    hint={micHint}
                    onClick={recording ? () => void c.stopRecording() : () => void c.startRecording()}
                  />
                </div>
              </div>
              {recording ? (
                <Button variant="ghost" className="mt-2" onClick={c.cancelRecording}>
                  {s.cancel}
                </Button>
              ) : (
                <div className="mt-4 grid w-full max-w-md grid-cols-2 gap-3">
                  <Button variant="outline" icon="play" onClick={() => setSheet('sample')} disabled={busy}>
                    {s.sample}
                  </Button>
                  <Button variant="outline" icon="keyboard" onClick={() => setSheet('keyboard')} disabled={busy}>
                    {s.keyboard}
                  </Button>
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
      <div ref={endRef} />

      <KeyboardSheet open={sheet === 'keyboard'} onClose={() => setSheet('none')} onSubmit={c.submitText} s={s} />
      <SampleSheet open={sheet === 'sample'} onClose={() => setSheet('none')} onPick={c.startDemo} lang={lang} s={s} />
    </div>
  );
}
