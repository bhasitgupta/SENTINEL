import type { ReactNode } from 'react';

/** Speech bubble with a shield inside (UI_UX_SPEC §7), in the burgundy brand colour. */
export function LogoMark({ size = 40 }: { size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="af-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b0153d" />
          <stop offset="1" stopColor="#6d001a" />
        </linearGradient>
      </defs>
      <path
        d="M24 4C12.4 4 4 11.6 4 21.5c0 5.3 2.5 10 6.6 13.2L9 44l9.3-5.2c1.8.4 3.7.7 5.7.7 11.6 0 20-7.8 20-18S35.6 4 24 4Z"
        fill="url(#af-g)"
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
  );
}

export function Wordmark({ local }: { local: string }): ReactNode {
  return (
    <span className="flex items-center gap-3">
      <LogoMark size={40} />
      <span className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight">AskFirst</span>
        <span className="mt-0.5 hidden whitespace-nowrap font-display text-base text-brand-300 min-[440px]:block">
          {local}
        </span>
      </span>
    </span>
  );
}
