import { useMemo, useState } from 'react';
import { Filter, ScanLine, Shirt, Sparkles, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/common/PageHeader';
import { ButtonLink } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { EmptyState, ErrorState, SkeletonGrid } from '@/components/common/States';
import { ClothingGrid } from '@/components/wardrobe/ClothingCard';
import {
  WardrobeFilters,
  countActiveFilters,
  emptyWardrobeFilters,
  type WardrobeFilterState,
} from './WardrobeFilters';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import { storedValue, writeValue } from '@/lib/preferences';
import { cn } from '@/lib/utils';
import {
  applyQuickFilter,
  countAnalysed,
  countRarelyWorn,
  type QuickFilter,
} from '@/lib/wardrobe-quick-filters';
import { relativeTime } from '@/lib/utils';
import {
  CURRENT_LIFE_CYCLE_STATUSES,
  DEPARTED_LIFE_CYCLE_STATUSES,
  LIFE_CYCLE_ACTIONS,
  hasDeparted,
} from '@/types';

export default function WardrobePage() {
  const [filters, setFilters] = useState<WardrobeFilterState>(emptyWardrobeFilters);
  /*
   * A garment you have exchanged, donated or sold stays in the database for history, but it is not
   * something you own any more. Showing it beside your real wardrobe made a completed exchange look
   * as though nothing had happened; "Past items" is where those records now live.
   */
  const [scope, setScope] = useState<'current' | 'past'>('current');
  /*
   * The count badges ("11 analysed", "2 rarely worn") invite a click, so they now behave like one.
   * These are answered from the items already loaded rather than sent to the server: they describe
   * the list on screen, and adding two more query parameters for them would not make it faster.
   */
  const [quickFilter, setQuickFilter] = useState<QuickFilter>(null);
  const [view, setView] = useState<'grid' | 'list'>(() => storedValue<'grid' | 'list'>('wardrobe-view', 'grid'));

  const changeView = (next: 'grid' | 'list') => {
    setView(next);
    writeValue('wardrobe-view', next);
  };

  // An explicit lifecycle choice in the filters panel overrides the scope toggle.
  const scopedFilters: WardrobeFilterState = {
    ...filters,
    lifeCycleStatuses: filters.lifeCycleStatuses.length
      ? filters.lifeCycleStatuses
      : scope === 'past'
        ? DEPARTED_LIFE_CYCLE_STATUSES
        : CURRENT_LIFE_CYCLE_STATUSES,
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.wardrobe.list(scopedFilters),
    queryFn: () => wardrobeService.list(scopedFilters),
  });

  const { data: allItems } = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const loaded = data ?? [];
  const items = useMemo(() => applyQuickFilter(loaded, quickFilter), [loaded, quickFilter]);
  // Praise badges describe clothes you still have, so departed garments are excluded from them.
  const currentItems = (allItems ?? []).filter((item) => !hasDeparted(item.lifeCycleStatus));
  const departed = (allItems ?? []).length - currentItems.length;
  const total = currentItems.length;
  const activeFilters = countActiveFilters(filters);

  const stats = useMemo(() => {
    const source = currentItems;
    return {
      needsRepair: source.filter((item) => item.lifeCycleStatus === 'Needs repair').length,
      analysed: countAnalysed(source),
      underused: countRarelyWorn(source),
      candidates: source.filter((item) =>
        (LIFE_CYCLE_ACTIONS as readonly string[]).includes(item.analysis?.recommendation ?? ''),
      ).length,
    };
  }, [currentItems]);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'My Wardrobe' }]}
        title="My Wardrobe"
        description="Every garment you own, catalogued and ready for styling, mending or passing on."
        actions={
          <>
            <ButtonLink to="/app/analyzer" variant="outline" size="md">
              <ScanLine className="h-4 w-4" aria-hidden />
              Analyze photo
            </ButtonLink>
            <ButtonLink to="/app/wardrobe/add" size="md">
              <Shirt className="h-4 w-4" aria-hidden />
              Add item
            </ButtonLink>
          </>
        }
      />

      {total > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Badge tone="neutral" size="md">
            {total} items
          </Badge>
          {stats.analysed > 0 && (
            <FilterBadge
              active={quickFilter === 'analysed'}
              onClick={() => setQuickFilter(quickFilter === 'analysed' ? null : 'analysed')}
              icon={<Sparkles className="h-3 w-3" aria-hidden />}
              label={`${stats.analysed} analysed`}
            />
          )}
          {stats.needsRepair > 0 && (
            <Badge tone="warning" size="md" dot>
              {stats.needsRepair} need repair
            </Badge>
          )}
          {stats.underused > 0 && (
            <FilterBadge
              active={quickFilter === 'rarely-worn'}
              onClick={() => setQuickFilter(quickFilter === 'rarely-worn' ? null : 'rarely-worn')}
              label={`${stats.underused} rarely worn`}
            />
          )}
        </div>
      )}

      {quickFilter && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Showing:</span>
          <button
            type="button"
            onClick={() => setQuickFilter(null)}
            className="inline-flex items-center gap-1.5 rounded-full border border-forest bg-forest-50 px-3 py-1.5 text-xs font-medium text-forest-800 hover:bg-forest-100"
          >
            {quickFilter === 'analysed' ? 'Analysed items' : 'Rarely worn (3 wears or fewer)'}
            <X className="h-3 w-3" aria-hidden />
            <span className="sr-only">Clear this filter</span>
          </button>
          <span className="text-xs text-muted">
            {items.length} of {loaded.length} shown
          </span>
        </div>
      )}

      {departed > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Wardrobe scope">
          {(
            [
              { value: 'current', label: 'Current wardrobe' },
              { value: 'past', label: `Past items (${departed})` },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setScope(option.value)}
              aria-pressed={scope === option.value}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                scope === option.value
                  ? 'border-forest bg-forest text-white'
                  : 'border-line-strong bg-white text-ink hover:border-forest-300',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <WardrobeFilters
        filters={filters}
        onChange={setFilters}
        view={view}
        onViewChange={changeView}
        total={total}
        shown={items.length}
      />

      {isLoading ? (
        <SkeletonGrid count={8} />
      ) : isError ? (
        <ErrorState
          title="Your wardrobe could not be loaded"
          description="There was a problem fetching your items. Try again, or add a new garment."
          onRetry={() => void refetch()}
        />
      ) : items.length === 0 ? (
        quickFilter ? (
          <EmptyState
            icon={<Filter className="h-6 w-6" aria-hidden />}
            title={quickFilter === 'analysed' ? 'No analysed items here' : 'No rarely worn items here'}
            description={
              quickFilter === 'analysed'
                ? 'Everything on screen is still waiting for its first analysis.'
                : 'Nothing on screen has been worn three times or fewer.'
            }
            action={{ label: 'Show every item', onClick: () => setQuickFilter(null) }}
          />
        ) : activeFilters > 0 ? (
          <EmptyState
            icon={<Shirt className="h-6 w-6" />}
            title="No items match these filters"
            description="Try widening your filters, or reset them to see your whole wardrobe again."
            action={{ label: 'Reset filters', onClick: () => setFilters(emptyWardrobeFilters) }}
            secondaryAction={{ label: 'Add an item', to: '/app/wardrobe/add' }}
          />
        ) : (
          <EmptyState
            icon={<Shirt className="h-6 w-6" />}
            title="Your wardrobe is empty"
            description="Add your first garment manually, or upload a photo to the analyzer and save the result straight into your wardrobe."
            action={{ label: 'Add your first item', to: '/app/wardrobe/add' }}
            secondaryAction={{ label: 'Try the analyzer', to: '/app/analyzer' }}
          />
        )
      ) : (
        <>
          <ClothingGrid items={items} view={view} />
          <p className="mt-4 text-center text-2xs text-muted-light">
            Showing {items.length} of {total} items
            {allItems && allItems.length > 0 && ` · most recently added ${relativeTime(allItems[0]?.addedAt)}`}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * A count badge that doubles as a filter toggle. Exists so the numbers above the grid answer the
 * question they provoke — "which ones?" — instead of being decoration.
 */
function FilterBadge({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
        active
          ? 'border-forest bg-forest text-white'
          : 'border-line-strong bg-white text-ink hover:border-forest-300 hover:bg-forest-50',
      )}
    >
      {icon}
      {label}
    </button>
  );
}
