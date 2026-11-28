import type { ReactNode } from 'react';
import { BRAND, SHIELD_INNER_PATH, SHIELD_PATH, WAVE_BARS } from '@/lib/brandMark';

/**
 * Sentinel mark: a burgundy shield guarding a white voice waveform. The gradient id is shared
 * on purpose; every instance defines the same gradient, so duplicates render identically.
 */
export function LogoMark({ size = 40 }: { size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sentinel-g" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={BRAND.burgundyLight} />
          <stop offset="1" stopColor={BRAND.burgundy} />
        </linearGradient>
      </defs>
      <path
        d={SHIELD_PATH}
        fill="url(#sentinel-g)"
        stroke={BRAND.rose}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d={SHIELD_INNER_PATH} fill="none" stroke={BRAND.white} strokeOpacity="0.18" strokeWidth="1" />
      {WAVE_BARS.map(([x, y, h]) => (
        <rect key={x} x={x} y={y} width="3" height={h} rx="1.5" fill={BRAND.white} />
      ))}
    </svg>
  );
}

/** `compact` hides the name on very narrow phones when the top bar carries an extra button. */
export function Wordmark({ local, compact = false }: { local: string; compact?: boolean }): ReactNode {
  return (
    <span className="flex items-center gap-3">
      <LogoMark size={40} />
      <span className={`flex flex-col leading-none ${compact ? 'max-[399px]:sr-only' : ''}`}>
        <span className="font-display text-[1.45rem] leading-none tracking-tight">Sentinel</span>
        <span className="mt-1 hidden text-[0.8rem] font-semibold whitespace-nowrap text-brand-300 min-[440px]:block">
          {local}
        </span>
      </span>
    </span>
  );
}
