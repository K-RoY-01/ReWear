import { forwardRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'subtle' | 'danger' | 'peach';
type Size = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-forest text-white shadow-soft hover:bg-forest-700 active:bg-forest-800 disabled:bg-forest-300',
  secondary:
    'bg-forest-800 text-white shadow-soft hover:bg-forest-900 active:bg-forest-900 disabled:bg-forest-400',
  outline:
    'border border-line-strong bg-white text-ink hover:border-forest-300 hover:bg-forest-50 active:bg-forest-100 disabled:text-muted-light',
  ghost: 'bg-transparent text-ink hover:bg-cream-deep active:bg-line disabled:text-muted-light',
  subtle: 'bg-forest-50 text-forest-800 hover:bg-forest-100 active:bg-forest-200 disabled:text-forest-300',
  danger: 'bg-[#B4453A] text-white hover:bg-[#9C3A30] active:bg-[#8A332A] disabled:bg-[#D9A9A3]',
  peach: 'bg-peach text-forest-900 hover:bg-peach-600 hover:text-white active:bg-[#C97F62]',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 gap-1.5 px-3 text-[0.8125rem]',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2.5 px-6 text-[0.9375rem]',
  icon: 'h-10 w-10 justify-center',
  'icon-sm': 'h-8 w-8 justify-center',
};

const BASE =
  'inline-flex select-none items-center rounded-full font-medium transition-all duration-200 ease-editorial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:ring-offset-cream disabled:cursor-not-allowed disabled:shadow-none';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  loadingLabel?: string;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingLabel,
    fullWidth,
    children,
    disabled,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full', className)}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          <span>{loadingLabel ?? 'Working…'}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
});

export interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** A router link that looks like a button — keeps semantics correct. */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  fullWidth,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full', className)}
      {...props}
    >
      {children}
    </Link>
  );
}
