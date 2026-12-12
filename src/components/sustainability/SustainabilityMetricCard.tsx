import { cn } from '@/lib/utils';
import { Badge } from '@/components/common/Badge';

export interface SustainabilityMetricCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  hint?: string;
  tone?: 'forest' | 'peach' | 'sage' | 'sky' | 'clay';
  /** Marks a metric whose value is seeded demo data rather than user activity. */
  demoLabel?: string;
  className?: string;
}

const TONES = {
  forest: 'bg-forest text-white',
  peach: 'bg-peach-100 text-[#9A5334]',
  sage: 'bg-sage text-forest',
  sky: 'bg-[#EDF3F6] text-[#3E6072]',
  clay: 'bg-[#F8EFE6] text-[#8A5732]',
};

export function SustainabilityMetricCard({
  label,
  value,
  icon,
  hint,
  tone = 'sage',
  demoLabel,
  className,
}: SustainabilityMetricCardProps) {
  return (
    <div className={cn('surface flex flex-col gap-2.5 p-4', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className={cn('grid h-8 w-8 place-items-center rounded-lg', TONES[tone])} aria-hidden>
          {icon}
        </span>
        {demoLabel && <Badge tone="peach">{demoLabel}</Badge>}
      </div>
      <div>
        <p className="font-serif text-[1.75rem] leading-none tabular-nums">{value}</p>
        <p className="mt-1 text-[0.8125rem] font-medium text-ink-soft">{label}</p>
        {hint && <p className="mt-0.5 text-2xs leading-relaxed text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export interface ActivityTimelineItem {
  id: string;
  type: string;
  itemName?: string | null;
  date: string;
  status: string;
  details: string;
  timestampLabel: string;
  origin: string;
}

export function ActivityTimeline({
  items,
  className,
}: {
  items: ActivityTimelineItem[];
  className?: string;
}) {
  return (
    <ol className={cn('relative space-y-0', className)}>
      {items.map((item, index) => (
        <li key={item.id} className="relative flex gap-3 pb-4 last:pb-0">
          {index !== items.length - 1 && (
            <span className="absolute left-[0.6875rem] top-6 h-full w-px bg-line" aria-hidden />
          )}
          <span
            className="relative z-10 mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-white text-forest"
            aria-hidden
          >
            <span className="h-1.5 w-1.5 rounded-full bg-forest" />
          </span>
          <div className="min-w-0 flex-1 pb-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[0.8125rem] font-medium text-ink">{item.type}</p>
              <p className="text-2xs text-muted-light">{item.timestampLabel}</p>
            </div>
            {item.itemName && <p className="text-xs text-muted">{item.itemName}</p>}
            <p className="mt-1 text-xs leading-relaxed text-muted">{item.details}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge tone={item.status === 'Completed' ? 'success' : 'neutral'} dot>
                {item.status}
              </Badge>
              {item.origin === 'seeded demo' && <Badge tone="peach">Seeded demo</Badge>}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
