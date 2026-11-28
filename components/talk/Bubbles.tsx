import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { LogoMark } from '@/components/brand/Logo';

export function TranscriptBubble({
  label,
  text,
  sampleTag,
}: {
  label: string;
  text: string;
  sampleTag?: string;
}): ReactNode {
  return (
    <div className="ml-auto w-fit max-w-[90%] animate-in-right rounded-3xl rounded-br-md border border-line bg-surface-2 px-5 py-4">
      <p className="mb-1 flex items-center gap-2 text-base font-semibold text-ink-faint">
        {label}
        {sampleTag ? (
          <span className="rounded-full border border-brand-300/60 px-2.5 text-[1rem] text-brand-300">
            {sampleTag}
          </span>
        ) : null}
      </p>
      <p className="text-lg leading-snug">{text}</p>
    </div>
  );
}

export function AssistantBubble({
  text,
  name,
  replayLabel,
  stopLabel,
  onReplay,
  onStop,
  speaking,
}: {
  text: string;
  name: string;
  replayLabel: string;
  stopLabel: string;
  onReplay?: () => void;
  onStop?: () => void;
  speaking?: boolean;
}): ReactNode {
  return (
    <div className="w-fit max-w-[92%] animate-in-left rounded-3xl rounded-bl-md border border-brand-500/50 bg-gradient-to-br from-brand/50 to-surface px-5 py-4">
      <p className="mb-1 flex items-center gap-2 text-base font-semibold text-brand-100">
        <LogoMark size={24} />
        {name}
      </p>
      <p className="text-xl leading-snug font-semibold">{text}</p>
      {onReplay || onStop ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {speaking && onStop ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex min-h-[2.8rem] items-center gap-2 rounded-full border border-line-strong px-4 text-base font-semibold hover:bg-surface-2"
            >
              <Icon name="stop" size={20} /> {stopLabel}
            </button>
          ) : onReplay ? (
            <button
              type="button"
              onClick={onReplay}
              aria-label={replayLabel}
              className="inline-flex min-h-[2.8rem] items-center gap-2 rounded-full border border-line-strong px-4 text-base font-semibold hover:bg-surface-2"
            >
              <Icon name="speaker" size={22} /> {replayLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
