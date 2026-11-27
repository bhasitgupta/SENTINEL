'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Wordmark } from '@/components/brand/Logo';
import { Icon } from '@/components/ui/Icon';

export function TopBar({ back }: { back?: boolean }): ReactNode {
  const { s } = useApp();
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-black/70 backdrop-blur-md">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-black">
        {s.skip}
      </a>
      <nav className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2" aria-label="AskFirst">
        <Link href="/" className="flex min-h-[2.8rem] items-center rounded-xl" aria-label={`AskFirst ${s.appLocal}`}>
          {back ? <Icon name="back" size={28} className="mr-1 text-ink-muted" /> : null}
          <Wordmark local={s.appLocal} />
        </Link>
        <div className="flex items-center gap-1">
          <Link
            href="/about"
            className="hidden min-h-[2.8rem] items-center rounded-xl px-3 text-base font-semibold text-ink-muted hover:bg-surface-2 hover:text-white min-[480px]:flex"
          >
            {s.aboutLink}
          </Link>
          <Link
            href="/family"
            className="flex min-h-[2.8rem] items-center gap-2 rounded-xl border border-line-strong px-3 text-base font-semibold hover:border-brand-300"
          >
            <Icon name="users" size={22} />
            {s.familyLink}
          </Link>
        </div>
      </nav>
    </header>
  );
}

/** Always-visible emergency line (S1 footer). */
export function EmergencyFooter(): ReactNode {
  const { s } = useApp();
  return (
    <footer className="sticky bottom-0 z-20 border-t border-line/70 bg-black/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2">
        <span className="text-base text-ink-muted">{s.emergency}</span>
        <a
          href="tel:1930"
          className="inline-flex min-h-[2.8rem] items-center gap-2 rounded-xl bg-white px-4 py-1 text-base leading-tight font-extrabold text-black hover:bg-brand-100"
        >
          <Icon name="phone" size={20} />
          {s.call1930}
        </a>
      </div>
    </footer>
  );
}
