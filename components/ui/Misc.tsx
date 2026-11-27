'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

export function Spinner({ label }: { label: string }): ReactNode {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-2 text-center">
      <span
        aria-hidden="true"
        className="size-12 animate-spin-slow rounded-full border-4 border-line-strong border-t-brand-300"
      />
      <span className="text-lg text-ink-muted">{label}</span>
    </div>
  );
}

/** Fades content in when it scrolls into view (CSS transition, IntersectionObserver). */
export function Reveal({
  children,
  delay = 0,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: 'div' | 'section' | 'li' | 'article';
}): ReactNode {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      el.classList.add('is-visible');
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag
      ref={(n: HTMLElement | null) => {
        ref.current = n;
      }}
      className={`reveal ${className}`}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
