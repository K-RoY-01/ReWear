import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/common/States';

export interface ChartCardProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  loading?: boolean;
  height?: number;
}

export function ChartCard({
  title,
  description,
  action,
  children,
  footer,
  className,
  loading,
  height = 260,
}: ChartCardProps) {
  return (
    <section className={cn('surface flex flex-col p-4 sm:p-5', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-[1.0625rem] leading-snug">{title}</h2>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div style={{ minHeight: height }} className="flex-1">
        {loading ? <Skeleton className="h-full w-full" /> : children}
      </div>
      {footer && <div className="mt-3 border-t border-line pt-3 text-2xs leading-relaxed text-muted">{footer}</div>}
    </section>
  );
}

/** Shared chart tooltip so every Recharts surface looks consistent. */
export function ChartTooltip({
  active,
  payload,
  label,
  suffix,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; color?: string; dataKey?: string | number }[];
  label?: string | number;
  suffix?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 shadow-lift">
      {label !== undefined && (
        <p className="mb-1 text-2xs font-semibold uppercase tracking-[0.1em] text-muted-light">{label}</p>
      )}
      <ul className="space-y-0.5">
        {payload.map((entry, index) => (
          <li key={index} className="flex items-center gap-1.5 text-xs text-ink">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: entry.color ?? '#285C43' }}
              aria-hidden
            />
            <span className="capitalize text-muted">{entry.name ?? entry.dataKey}</span>
            <span className="ml-auto font-semibold tabular-nums">
              {entry.value}
              {suffix ?? ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const CHART_COLORS = {
  forest: '#285C43',
  forestLight: '#6E9C81',
  sage: '#C9DDD1',
  peach: '#E9A78E',
  clay: '#B4703F',
  sky: '#5C7E93',
  ink: '#252B28',
  line: '#E6E8E3',
};

/**
 * A fixed colour per activity type.
 *
 * The donut used to colour slices by their index in the *filtered* data, so a type changed colour
 * depending on which other types the account happened to have: with no repairs logged, "Clothing
 * donated" was drawn in the green that means "Clothing reused" elsewhere. The legend is the only
 * key on that chart, so an unstable colour is a correctness problem, not a cosmetic one.
 */
export const ACTIVITY_COLORS: Record<string, string> = {
  'Clothing reused': CHART_COLORS.forest,
  'Clothing repaired': CHART_COLORS.peach,
  'Clothing donated': CHART_COLORS.forestLight,
  'Exchange completed': CHART_COLORS.clay,
  'Resale completed': CHART_COLORS.sky,
  'Clothing upcycled': CHART_COLORS.sage,
  'Clothing recycled': '#8A9A8E',
  'Outfit saved': '#D9A48F',
  'Clothing analysed': '#A9B7AC',
};

/** Stable colour for a type, with a palette fallback for anything unmapped. */
export function activityColor(type: string, index = 0): string {
  return ACTIVITY_COLORS[type] ?? CHART_PALETTE[index % CHART_PALETTE.length];
}

export const CHART_PALETTE = [
  CHART_COLORS.forest,
  CHART_COLORS.peach,
  CHART_COLORS.forestLight,
  CHART_COLORS.clay,
  CHART_COLORS.sky,
  CHART_COLORS.sage,
  '#8A9A8E',
];
