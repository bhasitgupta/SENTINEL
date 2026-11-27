'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '@/lib/schemas/common';
import { encodeWav } from '@/lib/client/wav';

/**
 * Single shared <audio> element with an autoplay unlock on the first tap (VOICE_PIPELINE §5),
 * and a browser speechSynthesis fallback when Sarvam TTS fails.
 */
export function useAudioPlayer(): {
  isPlaying: boolean;
  unlock: () => void;
  play: (base64: string, mime: string) => Promise<void>;
  speakFallback: (text: string, lang: AppLanguage) => Promise<void>;
  stop: () => void;
} {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const doneRef = useRef<(() => void) | null>(null);
  const unlockedRef = useRef(false);
  const [isPlaying, setPlaying] = useState(false);

  const getAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const a = new Audio();
      a.preload = 'auto';
      audioRef.current = a;
    }
    return audioRef.current;
  }, []);

  const watchdogRef = useRef<number | null>(null);

  /** Never let the conversation hang if a browser forgets to fire "ended"/"end". */
  const arm = useCallback((ms: number, cb: () => void): void => {
    if (watchdogRef.current !== null) window.clearTimeout(watchdogRef.current);
    watchdogRef.current = window.setTimeout(cb, Math.min(Math.max(ms, 2000), 45_000));
  }, []);

  const finish = useCallback((): void => {
    if (watchdogRef.current !== null) window.clearTimeout(watchdogRef.current);
    watchdogRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPlaying(false);
    const done = doneRef.current;
    doneRef.current = null;
    done?.();
  }, []);

  const unlock = useCallback((): void => {
    if (unlockedRef.current) return;
    unlockedRef.current = true;
    const a = getAudio();
    const silent = URL.createObjectURL(encodeWav(new Float32Array(1600)));
    a.src = silent;
    a.muted = true;
    void a
      .play()
      .catch(() => undefined)
      .finally(() => {
        a.pause();
        a.muted = false;
        URL.revokeObjectURL(silent);
      });
    try {
      window.speechSynthesis?.getVoices();
    } catch {
      /* ignore */
    }
  }, [getAudio]);

  const stop = useCallback((): void => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.removeAttribute('src');
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
    finish();
  }, [finish]);

  const play = useCallback(
    (base64: string, mime: string): Promise<void> => {
      stop();
      return new Promise<void>((resolve, reject) => {
        let bytes: Uint8Array;
        try {
          const bin = atob(base64);
          bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        } catch (e) {
          reject(e);
          return;
        }
        const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
        urlRef.current = url;
        const a = getAudio();
        doneRef.current = resolve;
        a.onended = finish;
        a.onerror = () => {
          doneRef.current = null;
          finish();
          reject(new Error('audio playback failed'));
        };
        a.src = url;
        a.onloadedmetadata = () => {
          if (Number.isFinite(a.duration)) arm(a.duration * 1000 + 1500, finish);
        };
        arm(30_000, finish);
        setPlaying(true);
        a.play().catch((err: unknown) => {
          doneRef.current = null;
          finish();
          reject(err instanceof Error ? err : new Error('play blocked'));
        });
      });
    },
    [arm, finish, getAudio, stop],
  );

  const speakFallback = useCallback(
    (text: string, lang: AppLanguage): Promise<void> =>
      new Promise<void>((resolve) => {
        const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
        if (!synth) {
          resolve();
          return;
        }
        stop();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang === 'en' ? 'en-IN' : 'hi-IN';
        u.rate = 0.9;
        const voice = synth.getVoices().find((v) => v.lang === u.lang);
        if (voice) u.voice = voice;
        doneRef.current = resolve;
        u.onend = finish;
        u.onerror = finish;
        // ~12 chars/s at rate 0.9, plus margin; some browsers never fire onend.
        arm((text.length / 12) * 1000 + 2500, () => {
          synth.cancel();
          finish();
        });
        setPlaying(true);
        synth.speak(u);
      }),
    [arm, finish, stop],
  );

  useEffect(() => stop, [stop]);

  return { isPlaying, unlock, play, speakFallback, stop };
}
