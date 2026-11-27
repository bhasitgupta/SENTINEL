import type { ReactNode } from 'react';
import type { UiStrings } from '@/lib/i18n/strings';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';

function copyFor(code: string, s: UiStrings): { title: string; body: string; canRetry: boolean } {
  if (code === 'MIC_DENIED') return { title: s.micDeniedTitle, body: s.micDeniedBody, canRetry: true };
  if (code === 'MIC_UNSUPPORTED') return { title: s.errorTitle, body: s.micUnsupported, canRetry: false };
  if (code === 'RATE_LIMITED') return { title: s.errorTitle, body: s.errorRateLimited, canRetry: true };
  if (['NETWORK', 'TIMEOUT', 'STT_FAILED', 'LLM_FAILED'].includes(code)) {
    return { title: s.errorTitle, body: s.errorNetwork, canRetry: true };
  }
  return { title: s.errorTitle, body: s.errorGeneric, canRetry: true };
}

/** Friendly error with retry + keyboard + sample (E8, E9). */
export function ErrorPanel({
  code,
  s,
  onRetry,
  onKeyboard,
  onSample,
}: {
  code: string;
  s: UiStrings;
  onRetry: () => void;
  onKeyboard: () => void;
  onSample: () => void;
}): ReactNode {
  const c = copyFor(code, s);
  return (
    <section role="alert" className="animate-fade-up rounded-[1.5rem] border-2 border-med/70 bg-med-bg p-5">
      <h2 className="flex items-center gap-3 text-xl font-extrabold text-med">
        <Icon name="alert" size={30} /> {c.title}
      </h2>
      <p className="mt-2 text-lg">{c.body}</p>
      <div className="mt-4 flex flex-col gap-3">
        {c.canRetry ? (
          <Button variant="primary" size="lg" onClick={onRetry}>
            {s.retry}
          </Button>
        ) : null}
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <Button variant="outline" icon="keyboard" onClick={onKeyboard}>
            {s.keyboard}
          </Button>
          <Button variant="outline" icon="play" onClick={onSample}>
            {s.sample}
          </Button>
        </div>
      </div>
    </section>
  );
}
