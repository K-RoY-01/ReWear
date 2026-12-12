import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function ReWearMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="ReWear">
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <path
        d="M10.4 22.2V10.4h5.1c2.6 0 4.2 1.4 4.2 3.6 0 1.7-1 2.9-2.5 3.3l2.9 4.9h-2.5l-2.6-4.5h-2.3v4.5h-2.3Zm2.3-6.3h2.5c1.3 0 2-.6 2-1.7 0-1.1-.7-1.7-2-1.7h-2.5v3.4Z"
        fill="white"
      />
      <path
        d="M9 12.3c.6-2.6 2.6-4.5 5.2-5"
        stroke="#E9A78E"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function Logo({
  to = '/',
  variant = 'dark',
  showWordmark = true,
  className,
  onClick,
}: {
  to?: string;
  variant?: 'dark' | 'light';
  showWordmark?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn('group inline-flex items-center gap-2.5 rounded-lg focus-ring', className)}
      aria-label="ReWear — home"
    >
      <ReWearMark
        className={cn(
          'h-8 w-8 shrink-0 transition-transform duration-300 ease-editorial group-hover:rotate-[-4deg]',
          variant === 'light' ? 'text-white/95' : 'text-forest',
        )}
      />
      {showWordmark && (
        <span
          className={cn(
            'font-serif text-[1.1875rem] leading-none tracking-[-0.01em]',
            variant === 'light' ? 'text-white' : 'text-ink',
          )}
        >
          ReWear
        </span>
      )}
    </Link>
  );
}
