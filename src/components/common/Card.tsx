import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Card({
  className,
  children,
  as: Component = 'div',
  interactive,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'article' | 'section' | 'li';
  interactive?: boolean;
}) {
  return (
    <Component
      className={cn(
        'surface',
        interactive && 'transition-all duration-300 ease-editorial hover:-translate-y-0.5 hover:shadow-lift',
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
  icon,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sage text-forest" aria-hidden>
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="title-md text-[1.0625rem] leading-snug">{title}</h2>
          {description && <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('px-5 pb-5', className)}>{children}</div>;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  align = 'left',
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  align?: 'left' | 'center';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        align === 'center' && 'sm:flex-col sm:items-center sm:text-center',
        className,
      )}
    >
      <div className={cn('max-w-2xl', align === 'center' && 'mx-auto')}>
        {eyebrow && <p className="eyebrow mb-2.5">{eyebrow}</p>}
        <h2 className="display-2">{title}</h2>
        {description && <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function ViewAllLink({ to, label = 'View all' }: { to: string; label?: string }) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-1.5 rounded-full text-[0.8125rem] font-medium text-forest transition-colors hover:text-forest-800 focus-ring"
    >
      {label}
      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = 'sage',
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'sage' | 'peach' | 'cream' | 'forest';
  className?: string;
}) {
  const tones = {
    sage: 'bg-sage text-forest',
    peach: 'bg-peach-100 text-[#9A5334]',
    cream: 'bg-cream-deep text-ink-soft',
    forest: 'bg-forest text-white',
  };
  return (
    <div className={cn('surface flex flex-col gap-3 p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.8125rem] font-medium text-muted">{label}</p>
        {icon && <span className={cn('grid h-9 w-9 place-items-center rounded-xl', tones[tone])} aria-hidden>{icon}</span>}
      </div>
      <div>
        <p className="font-serif text-[1.75rem] leading-none text-ink sm:text-[2rem]">{value}</p>
        {hint && <p className="mt-1.5 text-xs leading-snug text-muted">{hint}</p>}
      </div>
    </div>
  );
}
