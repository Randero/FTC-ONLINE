import type { ButtonHTMLAttributes } from 'react';

const VARIANTS = {
  primary: 'bg-brand-600 text-white shadow-brand hover:bg-brand-500 focus-visible:outline-brand-400 disabled:bg-brand-600/50',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-2 focus-visible:outline-brand-400',
  danger: 'bg-danger text-white hover:opacity-90 focus-visible:outline-danger',
  ghost: 'text-muted hover:bg-surface-2 hover:text-ink focus-visible:outline-brand-400',
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

export function buttonClass(variant: ButtonVariant = 'primary', extra = ''): string {
  return `inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${VARIANTS[variant]} ${extra}`.trim();
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button {...props} className={buttonClass(variant, className)} />;
}
