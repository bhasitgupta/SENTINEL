'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/** "Thinking" indicator: three bouncing dots in an assistant-style bubble, with a live label. */
export function Spinner({ label }: { label: string }): ReactNode {
  return (
    <div
      role="status"
      className="flex w-fit animate-in-left items-center gap-4 rounded-3xl rounded-bl-md border border-brand-500/40 bg-surface px-5 py-4"
    >
      <span aria-hidden="true" className="flex items-end gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-2.5 animate-dot rounded-full bg-brand-300"
            style={{ animationDelay: `${i * 160}ms` }}
          />
        ))}
      </span>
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
