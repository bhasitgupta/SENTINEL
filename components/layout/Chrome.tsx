'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Wordmark } from '@/components/brand/Logo';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { LanguagePicker } from '@/components/onboarding/Onboarding';
import { LANGUAGE_NAMES } from '@/lib/i18n/strings';
import { guardCopy } from '@/lib/i18n/guard';
import { guardAvailable } from '@/lib/native/guard';

const LANG_GLYPH = { hi: 'अ', hinglish: 'Aa', en: 'A' } as const;

function NavLink({
  href,
  children,
  icon,
}: {
  href: string;
  children: ReactNode;
  icon?: 'users' | 'shield';
}): ReactNode {
  // The app bundle uses trailing slashes (/family/); compare without them.
  const active = (usePathname().replace(/\/+$/, '') || '/') === href;
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={[
        'flex min-h-[2.8rem] items-center gap-2 rounded-xl px-3 text-base font-semibold transition-colors',
        active ? 'bg-white text-black' : 'text-ink-muted hover:bg-surface-2 hover:text-white',
        icon ? 'border border-line-strong aria-[current=page]:border-white' : '',
      ].join(' ')}
    >
      {icon ? <Icon name={icon} size={22} /> : null}
      <span className={icon ? 'max-[379px]:sr-only' : ''}>{children}</span>
    </Link>
  );
}

export function TopBar({ back }: { back?: boolean }): ReactNode {
  const { s, lang } = useApp();
  const [langOpen, setLangOpen] = useState(false);
  // Protection screen exists only in the Android app (SMS and call guard).
  const [showGuard, setShowGuard] = useState(false);
  useEffect(() => setShowGuard(guardAvailable()), []);
  return (
    <header className="safe-top sticky top-0 z-30 border-b border-line/70 bg-black/75 backdrop-blur-md">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-black"
      >
        {s.skip}
      </a>
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2 lg:px-8"
        aria-label="Sentinel"
      >
        <Link
          href="/"
          className="flex min-h-[2.8rem] items-center rounded-xl"
          aria-label={`Sentinel ${s.appLocal}`}
        >
          {back ? <Icon name="back" size={28} className="mr-1 text-ink-muted" /> : null}
          <Wordmark local={s.appLocal} compact={showGuard} />
        </Link>
        <div className="flex items-center gap-1 md:gap-2">
          <div className="hidden md:block">
            <NavLink href="/about">{s.aboutLink}</NavLink>
          </div>
          {/* Desktop: inline segmented picker. Phone: one button that opens it in a sheet. */}
          <div className="hidden w-[15rem] lg:block">
            <LanguagePicker compact />
          </div>
          <button
            type="button"
            onClick={() => setLangOpen(true)}
            aria-label={`${s.langButton}: ${LANGUAGE_NAMES[lang]}`}
            className="grid size-[2.8rem] place-items-center rounded-xl border border-line-strong font-display text-lg text-ink-muted hover:border-brand-300 hover:text-white lg:hidden"
          >
            <span aria-hidden="true">{LANG_GLYPH[lang]}</span>
          </button>
          {showGuard ? (
            <NavLink href="/guard" icon="shield">
              {guardCopy(lang).nav}
            </NavLink>
          ) : null}
          <NavLink href="/family" icon="users">
            {s.familyLink}
          </NavLink>
        </div>
      </nav>
      <Sheet open={langOpen} onClose={() => setLangOpen(false)} title={s.languageLabel} closeLabel={s.back}>
        <LanguagePicker />
      </Sheet>
    </header>
  );
}

/** Always-visible emergency line (S1 footer). */
export function EmergencyFooter(): ReactNode {
  const { s } = useApp();
  return (
    <footer className="safe-bottom sticky bottom-0 z-20 border-t border-line/70 bg-black/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 lg:px-8">
        <span className="text-base text-ink-muted max-[419px]:sr-only">{s.emergency}</span>
        <a
          href="tel:1930"
          className="inline-flex min-h-[2.8rem] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-1 text-base leading-tight font-extrabold text-black hover:bg-brand-100 max-[419px]:flex-1"
        >
          <Icon name="phone" size={20} />
          {s.call1930}
        </a>
      </div>
    </footer>
  );
}
