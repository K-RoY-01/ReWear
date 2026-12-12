import { Link } from 'react-router-dom';
import { AlertTriangle, Eye, Shirt, Sparkles } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { SafeImage } from '@/components/common/SafeImage';
import { Badge, ConditionBadge, LifecycleStatusBadge } from '@/components/common/Badge';
import { Tooltip } from '@/components/common/Tooltip';
import type { ClothingItem } from '@/types';

export interface ClothingCardProps {
  item: ClothingItem;
  view?: 'grid' | 'list';
  onSelect?: (item: ClothingItem) => void;
  selectable?: boolean;
  selected?: boolean;
  className?: string;
}

export function ClothingCard({
  item,
  view = 'grid',
  onSelect,
  selectable,
  selected,
  className,
}: ClothingCardProps) {
  if (view === 'list') {
    return (
      <div className={cn('surface flex gap-4 p-3 transition-shadow hover:shadow-lift', className)}>
        <Link to={`/app/wardrobe/${item.id}`} className="shrink-0 focus-ring">
          <SafeImage
            src={item.imageUrl}
            alt={item.name}
            wrapperClassName="h-24 w-20 rounded-xl sm:h-28 sm:w-24"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                to={`/app/wardrobe/${item.id}`}
                className="line-clamp-1 text-[0.9375rem] font-medium text-ink hover:text-forest focus-ring"
              >
                {item.name}
              </Link>
              <p className="mt-0.5 text-xs text-muted">
                {item.category} · {item.color}
                {item.brand ? ` · ${item.brand}` : ''}
              </p>
            </div>
            <LifecycleStatusBadge status={item.lifeCycleStatus} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <ConditionBadge condition={item.condition} />
            <Badge tone="neutral">{item.wearCount} wears</Badge>
            {item.analysis && (
              <Badge tone="forest" icon={<Sparkles className="h-3 w-3" aria-hidden />}>
                Analysed
              </Badge>
            )}
          </div>
          <p className="mt-2 text-2xs text-muted-light">
            Added {formatDate(item.addedAt)} · Last worn{' '}
            {item.lastWornAt ? formatDate(item.lastWornAt) : 'not recorded'}
          </p>
        </div>
      </div>
    );
  }

  const interactive = Boolean(onSelect) || selectable;

  const card = (
    <div
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-300 ease-editorial',
        selected
          ? 'border-forest shadow-lift ring-2 ring-forest-200'
          : 'border-line shadow-card hover:-translate-y-0.5 hover:shadow-lift',
        className,
      )}
    >
      <div className="relative">
        <SafeImage
          src={item.imageUrl}
          alt={item.name}
          wrapperClassName="aspect-[4/5] w-full"
          className="transition-transform duration-500 ease-editorial group-hover:scale-[1.03]"
        />
        <span className="absolute left-2.5 top-2.5">
          <LifecycleStatusBadge status={item.lifeCycleStatus} />
        </span>
        {item.analysis && (
          <Tooltip content={`Analysis: ${item.analysis.recommendation}`}>
            <span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-white/95 text-forest shadow-soft">
              <Sparkles className="h-3 w-3" aria-hidden />
              <span className="sr-only">Has an analysis</span>
            </span>
          </Tooltip>
        )}
        {item.lifeCycleStatus === 'Needs repair' && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#FBF3E2] px-2 py-0.5 text-2xs font-medium text-[#8A6316]">
            <AlertTriangle className="h-3 w-3" aria-hidden />
            Repair needed
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <p className="text-2xs uppercase tracking-[0.1em] text-muted-light">{item.category}</p>
        <h3 className="mt-0.5 line-clamp-2 text-[0.875rem] font-medium leading-snug text-ink">{item.name}</h3>
        <p className="mt-1 text-xs text-muted">{item.color}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          <ConditionBadge condition={item.condition} />
          <span className="text-2xs text-muted-light">{item.wearCount}×</span>
        </div>
      </div>

      {selectable && (
        <span
          aria-hidden
          className={cn(
            'absolute right-2.5 top-2.5 grid h-5 w-5 place-items-center rounded-full border-2 transition-colors',
            selected ? 'border-forest bg-forest text-white' : 'border-white bg-white/80',
          )}
        >
          {selected && (
            <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" aria-hidden>
              <path d="M3.5 8.5l2.8 2.8 6-6.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>
      )}
    </div>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={() => onSelect?.(item)}
        aria-pressed={selectable ? selected : undefined}
        aria-label={`${item.name}, ${item.category}, ${item.condition}${selectable ? (selected ? ', selected' : ', not selected') : ''}`}
        className="block w-full rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
      >
        {card}
      </button>
    );
  }

  return (
    <Link
      to={`/app/wardrobe/${item.id}`}
      className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
      aria-label={`Open ${item.name}`}
    >
      {card}
    </Link>
  );
}

export function ClothingGrid({
  items,
  view = 'grid',
  className,
  emptyState,
}: {
  items: ClothingItem[];
  view?: 'grid' | 'list';
  className?: string;
  emptyState?: React.ReactNode;
}) {
  if (!items.length) return <>{emptyState}</>;

  return (
    <div
      className={cn(
        view === 'grid'
          ? 'grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4'
          : 'flex flex-col gap-3',
        className,
      )}
    >
      {items.map((item) => (
        <ClothingCard key={item.id} item={item} view={view} />
      ))}
    </div>
  );
}

export function ClothingMiniCard({ item }: { item: ClothingItem }) {
  return (
    <Link
      to={`/app/wardrobe/${item.id}`}
      className="group flex items-center gap-3 rounded-xl border border-line bg-white p-2 transition-all hover:border-forest-200 hover:shadow-soft focus-ring"
    >
      <SafeImage
        src={item.imageUrl}
        alt={item.name}
        wrapperClassName="h-14 w-12 shrink-0 rounded-lg"
      />
      <div className="min-w-0">
        <p className="truncate text-[0.8125rem] font-medium text-ink group-hover:text-forest">{item.name}</p>
        <p className="truncate text-2xs text-muted">{item.category}</p>
      </div>
    </Link>
  );
}

export function ClothingPlaceholderIcon({ className }: { className?: string }) {
  return <Shirt className={className} aria-hidden />;
}

export const WardrobeIcons = { Eye };
