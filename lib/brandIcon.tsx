import type { ReactElement } from 'react';

/** Brand mark rendered by next/og ImageResponse for PNG app icons. */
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
          d="M24 4C12.4 4 4 11.6 4 21.5c0 5.3 2.5 10 6.6 13.2L9 44l9.3-5.2c1.8.4 3.7.7 5.7.7 11.6 0 20-7.8 20-18S35.6 4 24 4Z"
          fill="#6d001a"
          stroke="#e4566f"
          strokeWidth="1.5"
        />
        <path d="M24 12.5 16 15.5v6c0 5 3.4 8.3 8 9.5 4.6-1.2 8-4.5 8-9.5v-6l-8-3Z" fill="#fff" />
        <path
          d="m20.5 21.6 2.6 2.6 4.8-5"
          fill="none"
          stroke="#6d001a"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
