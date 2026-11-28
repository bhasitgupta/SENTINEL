'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { subscribeLevel } from '@/lib/client/levelBus';
import { Icon } from '@/components/ui/Icon';

export type MicVisual = 'idle' | 'recording' | 'busy';

/**
 * Giant round mic button (168px+). While recording it becomes a stop button and a ring scales
 * with the live voice level (static bar for reduced motion, via CSS).
 */
export function MicButton({
  visual,
  label,
  hint,
  onClick,
}: {
  visual: MicVisual;
  label: string;
  hint?: string;
  onClick: () => void;
}): ReactNode {
  const ringRef = useRef<HTMLSpanElement>(null);
  const recording = visual === 'recording';

  useEffect(() => {
    if (!recording) return;
    return subscribeLevel((lvl) => {
      if (ringRef.current) ringRef.current.style.transform = `scale(${1 + lvl * 0.35})`;
    });
  }, [recording]);

  return (
    <div className="flex flex-col items-center gap-4">
      <button
        type="button"
        onClick={onClick}
        disabled={visual === 'busy'}
        aria-label={label}
        aria-pressed={recording}
        className={[
          'relative grid size-[8.4rem] place-items-center rounded-full text-white outline-offset-8',
          'transition-[transform,background-color,box-shadow] duration-200 ease-out active:scale-95',
          'disabled:cursor-not-allowed disabled:opacity-60',
          recording
            ? 'bg-black border-4 border-high shadow-[0_0_60px_-6px_rgb(255_90_102/0.7)]'
            : 'bg-brand border-4 border-brand-500 shadow-[0_0_80px_-10px_rgb(176_21_61/0.9)] hover:bg-brand-600',
        ].join(' ')}
      >
        {visual === 'idle' ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-brand-300/50 motion-safe:animate-ripple"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-brand-300/40 motion-safe:animate-ripple [animation-delay:1.4s]"
            />
          </>
        ) : null}
        {recording ? (
          <span
            ref={ringRef}
            aria-hidden="true"
            className="absolute -inset-3 rounded-full border-4 border-high/60 transition-transform duration-75"
          />
        ) : null}
        <Icon name={recording ? 'stop' : 'mic'} size={recording ? 54 : 64} strokeWidth={1.8} />
      </button>
      <p className="text-center text-xl font-extrabold text-balance" aria-hidden="true">
        {label}
      </p>
      {hint ? <p className="-mt-2 text-center text-base text-ink-muted">{hint}</p> : null}
    </div>
  );
}
