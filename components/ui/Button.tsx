import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export type Variant = 'primary' | 'brand' | 'outline' | 'ghost' | 'danger';
export type Size = 'md' | 'lg' | 'xl';

const BASE =
  'inline-flex items-center gap-3 rounded-2xl font-semibold leading-tight select-none ' +
  'transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out active:scale-[0.98] ' +
  'disabled:opacity-50 disabled:pointer-events-none touch-manipulation';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-white text-black hover:bg-brand-100 shadow-[0_8px_30px_-12px_rgb(255_255_255/0.5)]',
  brand:
    'bg-brand text-white border-2 border-brand-500 hover:bg-brand-600 shadow-[0_10px_40px_-12px_rgb(176_21_61/0.8)]',
  outline: 'bg-transparent text-white border-2 border-line-strong hover:border-brand-300 hover:bg-surface-2',
  ghost: 'bg-transparent text-ink-muted hover:text-white hover:bg-surface-2',
  danger: 'bg-transparent text-high border-2 border-high/70 hover:bg-high-bg',
};

// min heights: md 56px, lg 64px, xl 80px (touch targets ≥ 56px, NFR-05)
const SIZES: Record<Size, string> = {
  md: 'min-h-[2.8rem] px-5 py-2 text-base justify-center text-center',
  lg: 'min-h-[3.2rem] px-6 py-2 text-lg w-full justify-start text-left',
  xl: 'min-h-[4rem] px-7 py-3 text-xl w-full justify-start text-left',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra = ''): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

type Common = { variant?: Variant; size?: Size; icon?: IconName; children: ReactNode; className?: string };

export function Button({
  variant,
  size,
  icon,
  children,
  className = '',
  type = 'button',
  ...rest
}: Common & ButtonHTMLAttributes<HTMLButtonElement>): ReactNode {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon ? <Icon name={icon} size={size === 'xl' ? 30 : 26} className="shrink-0" /> : null}
      <span>{children}</span>
    </button>
  );
}

export function LinkButton({
  variant,
  size,
  icon,
  children,
  className = '',
  ...rest
}: Common & AnchorHTMLAttributes<HTMLAnchorElement>): ReactNode {
  return (
    <a className={buttonClass(variant, size, className)} {...rest}>
      {icon ? <Icon name={icon} size={size === 'xl' ? 30 : 26} className="shrink-0" /> : null}
      <span>{children}</span>
    </a>
  );
}
