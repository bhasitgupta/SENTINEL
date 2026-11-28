'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { guard, guardAvailable } from '@/lib/native/guard';

/**
 * Android app glue: opens the Protection screen after a Sentinel notification is tapped, and
 * keeps the language of native notifications in step with the app. Renders nothing.
 */
export function NativeBoot(): ReactNode {
  const router = useRouter();
  const { lang } = useApp();

  useEffect(() => {
    if (!guardAvailable()) return;
    const check = (): void => {
      void guard.consumeOpenTarget().then((target) => {
        if (target === 'guard') router.push('/guard');
      });
    };
    check();
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [router]);

  useEffect(() => {
    if (guardAvailable()) void guard.setOptions({ language: lang }).catch(() => undefined);
  }, [lang]);

  return null;
}
