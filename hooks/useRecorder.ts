'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { blobToWav16k } from '@/lib/client/wav';
import { setLevel } from '@/lib/client/levelBus';

export type RecorderState = 'idle' | 'requesting' | 'recording' | 'processing';
export type RecorderError = 'denied' | 'unsupported' | 'failed';
export interface RecorderResult {
  wav: Blob;
  durationMs: number;
  rms: number;
}

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'];

export class RecorderFailure extends Error {
  constructor(readonly kind: RecorderError) {
    super(kind);
  }
}

/** Mic → 16 kHz mono WAV (VOICE_PIPELINE §1). Always releases the mic when done. */
export function useRecorder(opts: { maxMs?: number; onAutoStop?: (r: RecorderResult | null) => void } = {}): {
  state: RecorderState;
  elapsedMs: number;
  start: () => Promise<void>;
  stop: () => Promise<RecorderResult | null>;
  cancel: () => void;
} {
  const maxMs = opts.maxMs ?? 25_000;
  const [state, setState] = useState<RecorderState>('idle');
  const [elapsedMs, setElapsed] = useState(0);

  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedRef = useRef(0);
  const stopPromiseRef = useRef<Promise<RecorderResult | null> | null>(null);
  const autoStopRef = useRef(opts.onAutoStop);
  autoStopRef.current = opts.onAutoStop;

  const cleanup = useCallback((): void => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    rafRef.current = null;
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => undefined);
    ctxRef.current = null;
    setLevel(0);
  }, []);

  const stop = useCallback((): Promise<RecorderResult | null> => {
    if (stopPromiseRef.current) return stopPromiseRef.current;
    const rec = recRef.current;
    if (!rec || rec.state === 'inactive') return Promise.resolve(null);
    setState('processing');
    const p = new Promise<RecorderResult | null>((resolve) => {
      rec.onstop = async () => {
        cleanup();
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        chunksRef.current = [];
        recRef.current = null;
        try {
          resolve(blob.size > 0 ? await blobToWav16k(blob) : null);
        } catch {
          resolve(null);
        } finally {
          stopPromiseRef.current = null;
          setState('idle');
        }
      };
      rec.stop();
    });
    stopPromiseRef.current = p;
    return p;
  }, [cleanup]);

  const cancel = useCallback((): void => {
    const rec = recRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = null;
      rec.stop();
    }
    recRef.current = null;
    chunksRef.current = [];
    stopPromiseRef.current = null;
    cleanup();
    setState('idle');
  }, [cleanup]);

  const start = useCallback(async (): Promise<void> => {
    if (recRef.current) return;
    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      throw new RecorderFailure('unsupported');
    }
    setState('requesting');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (e) {
      setState('idle');
      const name = e instanceof DOMException ? e.name : '';
      throw new RecorderFailure(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed');
    }
    streamRef.current = stream;

    const mimeType = MIME_TYPES.find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunksRef.current = [];
    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recRef.current = rec;

    // Live level meter (~60 fps, cheap) for the ring and the 3D orb.
    try {
      const AC: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      ctxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      const tick = (): void => {
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += (data[i] ?? 0) ** 2;
        setLevel(Math.min(1, Math.sqrt(sum / data.length) * 5));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* level meter is optional */
    }

    rec.start(250);
    startedRef.current = Date.now();
    setElapsed(0);
    setState('recording');
    timerRef.current = window.setInterval(() => {
      const ms = Date.now() - startedRef.current;
      setElapsed(ms);
      if (ms >= maxMs) {
        void stop().then((r) => autoStopRef.current?.(r));
      }
    }, 200);
  }, [maxMs, stop]);

  useEffect(() => cancel, [cancel]);

  return { state, elapsedMs, start, stop, cancel };
}
