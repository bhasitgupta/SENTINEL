import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { GuardCopy } from '@/lib/i18n/guard';

/** One protection feature: what it does, whether it is on (icon + word), and how to turn it on. */
export function PermissionRow({
  icon,
  copy,
  on,
  labels,
  onAction,
  onToggleOff,
  toggled,
  disabledText,
}: {
  icon: IconName;
  copy: { title: string; body: string; action: string };
  on: boolean;
  labels: Pick<GuardCopy, 'on' | 'off'>;
  onAction: () => void;
  /** When the permission is already granted, the user can still switch the feature off / on. */
  onToggleOff?: () => void;
  toggled?: boolean;
  disabledText?: string;
}): ReactNode {
  return (
    <div className="flex flex-col gap-3 rounded-[1.5rem] border border-line-strong bg-surface p-4 sm:flex-row sm:items-center">
      <span
        className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/50 text-brand-100"
        aria-hidden="true"
      >
        <Icon name={icon} size={26} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-extrabold">{copy.title}</h3>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 text-base font-semibold ${
              on ? 'bg-low-bg text-low' : 'bg-surface-2 text-ink-faint'
            }`}
          >
            <Icon name={on ? 'check' : 'x'} size={16} />
            {on ? labels.on : labels.off}
          </span>
        </div>
        <p className="mt-1 text-base text-ink-muted">{disabledText ?? copy.body}</p>
      </div>
      {disabledText ? null : onToggleOff ? (
        <Button variant="outline" onClick={onToggleOff} className="sm:w-auto">
          {toggled ? labels.off : labels.on}
        </Button>
      ) : on ? null : (
        <Button variant="primary" onClick={onAction} className="sm:w-auto">
          {copy.action}
        </Button>
      )}
    </div>
  );
}
