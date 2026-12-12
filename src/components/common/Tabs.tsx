import { useId } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem {
  value: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  variant?: 'underline' | 'pill';
  className?: string;
  ariaLabel?: string;
  fullWidth?: boolean;
}

export function Tabs({
  items,
  value,
  onChange,
  variant = 'underline',
  className,
  ariaLabel = 'Tabs',
  fullWidth,
}: TabsProps) {
  const id = useId();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        variant === 'underline'
          ? 'flex gap-1 overflow-x-auto border-b border-line no-scrollbar'
          : 'inline-flex gap-1 rounded-full border border-line bg-white p-1',
        fullWidth && 'w-full',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            id={`${id}-${item.value}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls={`${id}-panel-${item.value}`}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2',
              variant === 'underline'
                ? cn(
                    '-mb-px border-b-2 px-1 py-2.5 text-[0.8125rem] sm:px-2.5',
                    active
                      ? 'border-forest text-forest-800'
                      : 'border-transparent text-muted hover:border-line-strong hover:text-ink',
                  )
                : cn(
                    'rounded-full px-3.5 py-1.5 text-[0.8125rem]',
                    active ? 'bg-forest text-white' : 'text-muted hover:bg-cream-deep hover:text-ink',
                  ),
              fullWidth && 'flex-1 justify-center',
            )}
          >
            {item.icon}
            {item.label}
            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-px text-2xs font-semibold tabular-nums',
                  active ? 'bg-white/20 text-white' : 'bg-cream-deep text-muted',
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
