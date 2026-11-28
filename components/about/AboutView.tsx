'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { pageCopy } from '@/lib/i18n/pages';
import { useApp } from '@/components/providers/AppProvider';
import { VoiceOrb } from '@/components/visual/VoiceOrb';
import { Reveal } from '@/components/ui/Misc';
import { buttonClass } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';

/** Story page for judges and families: 3D hero, stats, how it works, safety (Lenis + reveal). */
export function AboutView(): ReactNode {
  const { lang } = useApp();
  const p = pageCopy(lang);

  return (
    <div className="overflow-hidden">
      <section className="relative mx-auto flex min-h-[85dvh] max-w-6xl flex-col items-center justify-center px-4 py-12 text-center">
        <VoiceOrb
          mode="speaking"
          className="absolute top-1/2 left-1/2 size-[30rem] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 opacity-90"
        />
        <div className="relative flex flex-col items-center">
          <p className="animate-fade-up rounded-full border border-brand-300/50 bg-black/60 px-4 py-1 text-base font-semibold text-brand-100">
            {p.aboutEyebrow}
          </p>
          <h1 className="display mt-6 max-w-[16ch] animate-fade-up text-[2.6rem] [animation-delay:120ms] min-[600px]:text-[3.8rem]">
            {p.aboutTitle}
          </h1>
          <p className="mt-6 max-w-[38ch] animate-fade-up text-lg text-ink-muted [animation-delay:240ms]">
            {p.aboutLead}
          </p>
          <Link
            href="/"
            className={buttonClass(
              'primary',
              'lg',
              'mt-8 w-auto! justify-center! animate-fade-up px-10 [animation-delay:360ms]',
            )}
          >
            <Icon name="mic" size={26} />
            <span>{p.aboutCta}</span>
          </Link>
        </div>
      </section>

      <section className="border-y border-line bg-surface/60">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-px bg-line min-[600px]:grid-cols-3">
          {p.stats.map((st, i) => (
            <Reveal key={st.label} delay={i * 100} className="bg-black px-6 py-8 text-center">
              <p className="text-[2.2rem] leading-none font-extrabold text-white">{st.value}</p>
              <p className="mt-2 text-base text-ink-muted">{st.label}</p>
            </Reveal>
          ))}
        </div>
        <p className="mx-auto max-w-6xl px-4 py-3 text-center text-base text-ink-faint">{p.statsSource}</p>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <Reveal>
          <h2 className="display text-[2.4rem]">{p.stepsTitle}</h2>
        </Reveal>
        <ol className="mt-8 grid grid-cols-1 gap-4 min-[700px]:grid-cols-3">
          {p.steps.map((st, i) => (
            <Reveal
              as="li"
              key={st.title}
              delay={i * 120}
              className="rounded-[1.5rem] border border-line-strong bg-gradient-to-b from-brand/40 to-surface p-6"
            >
              <h3 className="text-xl font-extrabold">{st.title}</h3>
              <p className="mt-2 text-lg text-ink-muted">{st.body}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="bg-white py-16 text-black">
        <div className="mx-auto max-w-6xl px-4">
          <Reveal>
            <h2 className="display flex items-center gap-3 text-[2.4rem]">
              <Icon name="shield" size={36} className="text-brand" /> {p.safetyTitle}
            </h2>
          </Reveal>
          <div className="mt-8 grid grid-cols-1 gap-4 min-[700px]:grid-cols-3">
            {p.safety.map((st, i) => (
              <Reveal
                key={st.title}
                delay={i * 120}
                className="rounded-[1.5rem] border-2 border-black/10 p-6"
              >
                <h3 className="text-xl font-extrabold text-brand">{st.title}</h3>
                <p className="mt-2 text-lg text-black/75">{st.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand px-4 py-20 text-center">
        <Reveal>
          <p className="mx-auto max-w-[18ch] display text-[2.6rem]">{p.closing}</p>
          <Link href="/" className={buttonClass('primary', 'lg', 'mt-8 w-auto! justify-center! px-10')}>
            <Icon name="mic" size={26} />
            <span>{p.aboutCta}</span>
          </Link>
        </Reveal>
      </section>
    </div>
  );
}
