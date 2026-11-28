'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

/**
 * Accessible bottom sheet built on the native <dialog> element: focus trap, Esc to close and
 * inert background come from the browser.
 */
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  children,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
  dismissible?: boolean;
}): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      data-lenis-prevent
      onCancel={(e) => {
        e.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(e) => {
        if (dismissible && e.target === ref.current) onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[1.75rem] border border-b-0 border-line-strong bg-surface p-0 text-ink backdrop:bg-black/75 backdrop:backdrop-blur-sm open:animate-sheet-up sm:open:animate-fade-up sm:mx-auto sm:mb-auto sm:max-w-xl sm:rounded-[1.75rem] sm:border-b"
    >
      <div className="mx-auto max-w-xl px-5 pt-3 pb-8">
        <div className="mx-auto mb-4 h-1.5 w-14 rounded-full bg-line-strong" aria-hidden="true" />
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-xl font-extrabold leading-tight">{title}</h2>
          {dismissible ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="-mr-2 grid size-[2.8rem] shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-2 hover:text-white"
            >
              <Icon name="x" />
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </dialog>
  );
}
