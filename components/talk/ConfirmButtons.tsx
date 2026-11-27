import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';

/** Tap alternative to saying yes/no for the read-back (S4). */
export function ConfirmButtons({
  yesLabel,
  noLabel,
  hint,
  onYes,
  onNo,
  disabled,
}: {
  yesLabel: string;
  noLabel: string;
  hint: string;
  onYes: () => void;
  onNo: () => void;
  disabled?: boolean;
}): ReactNode {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <Button variant="primary" size="lg" icon="check" onClick={onYes} disabled={disabled}>
          {yesLabel}
        </Button>
        <Button variant="outline" size="lg" icon="x" onClick={onNo} disabled={disabled}>
          {noLabel}
        </Button>
      </div>
      <p className="text-center text-base text-ink-muted">{hint}</p>
    </div>
  );
}
