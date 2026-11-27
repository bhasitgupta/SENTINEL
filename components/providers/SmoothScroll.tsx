'use client';

import { useEffect } from 'react';

/**
 * Lenis smooth scrolling for desktop pointers. Loaded lazily (not in the first-load bundle),
 * skipped for reduced motion and touch screens, where native scrolling is better.
 */
export function SmoothScroll(): null {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (reduce || coarse) return;

    let raf = 0;
    let destroy: (() => void) | null = null;
    let cancelled = false;

    void import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({ duration: 1.1, smoothWheel: true, anchors: true });
      const loop = (time: number): void => {
        lenis.raf(time);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      destroy = () => lenis.destroy();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      destroy?.();
    };
  }, []);

  return null;
}
