import type { ReactElement } from 'react';
import { BRAND, SHIELD_INNER_PATH, SHIELD_PATH, WAVE_BARS } from '@/lib/brandMark';

/** Sentinel mark rendered by next/og ImageResponse for PNG app icons. */
export function brandIconElement(size: number): ReactElement {
  return (
    <div
      style={{
        width: size,
        height: size,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at 50% 35%, #2a0510 0%, #000 70%)',
      }}
    >
      <svg width={size * 0.72} height={size * 0.72} viewBox="0 0 48 48">
        <path
          d={SHIELD_PATH}
          fill={BRAND.burgundy}
          stroke={BRAND.rose}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d={SHIELD_INNER_PATH} fill="none" stroke={BRAND.white} strokeOpacity="0.18" strokeWidth="1" />
        {WAVE_BARS.map(([x, y, h]) => (
          <rect key={x} x={x} y={y} width="3" height={h} rx="1.5" fill={BRAND.white} />
        ))}
      </svg>
    </div>
  );
}
