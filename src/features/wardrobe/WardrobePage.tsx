import { useMemo, useState } from 'react';
import { ScanLine, Shirt, Sparkles } from 'lucide-react';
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
import { relativeTime } from '@/lib/utils';
import { LIFE_CYCLE_ACTIONS } from '@/types';

export default function WardrobePage() {
  const [filters, setFilters] = useState<WardrobeFilterState>(emptyWardrobeFilters);
  const [view, setView] = useState<'grid' | 'list'>(() => storedValue<'grid' | 'list'>('wardrobe-view', 'grid'));

  const changeView = (next: 'grid' | 'list') => {
    setView(next);
    writeValue('wardrobe-view', next);
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.wardrobe.list(filters),
    queryFn: () => wardrobeService.list(filters),
  });

  const { data: allItems } = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const items = data ?? [];
  const total = allItems?.length ?? 0;
  const activeFilters = countActiveFilters(filters);

  const stats = useMemo(() => {
    const source = allItems ?? [];
    return {
      needsRepair: source.filter((item) => item.lifeCycleStatus === 'Needs repair').length,
      analysed: source.filter((item) => Boolean(item.analysis)).length,
      underused: source.filter((item) => item.wearCount <= 3).length,
      candidates: source.filter((item) =>
        (LIFE_CYCLE_ACTIONS as readonly string[]).includes(item.analysis?.recommendation ?? ''),
      ).length,
    };
  }, [allItems]);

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
            <Badge tone="forest" size="md">
              <Sparkles className="h-3 w-3" aria-hidden />
              {stats.analysed} analysed
            </Badge>
          )}
          {stats.needsRepair > 0 && (
            <Badge tone="warning" size="md" dot>
              {stats.needsRepair} need repair
            </Badge>
          )}
          {stats.underused > 0 && (
            <Badge tone="peach" size="md">
              {stats.underused} rarely worn
            </Badge>
          )}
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
        activeFilters > 0 ? (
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
