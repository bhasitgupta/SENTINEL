'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Button, buttonClass } from '@/components/ui/Button';
import { LogoMark } from '@/components/brand/Logo';

export function NotFoundView(): ReactNode {
  const { s } = useApp();
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-4 text-center"
    >
      <LogoMark size={72} />
      <h1 className="display text-[2.2rem]">{s.notFound}</h1>
      <Link href="/" className={buttonClass('primary', 'lg')}>
        {s.goHome}
      </Link>
    </main>
  );
}

export function ErrorView({ reset }: { reset: () => void }): ReactNode {
  const { s } = useApp();
  return (
    <main
      id="main"
      role="alert"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-4 text-center"
    >
      <LogoMark size={72} />
      <h1 className="display text-[2.2rem]">{s.errorTitle}</h1>
      <p className="text-lg text-ink-muted">{s.errorGeneric}</p>
      <Button variant="primary" size="lg" onClick={reset}>
        {s.retry}
      </Button>
      <a href="tel:1930" className={buttonClass('outline', 'lg')}>
        {s.call1930}
      </a>
    </main>
  );
}
