import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, ShoppingBag } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { ButtonLink } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { EmptyState, ErrorState, SkeletonGrid } from '@/components/common/States';
import { MarketplaceListingCard } from '@/components/marketplace/MarketplaceListingCard';
import {
  MarketplaceFilter,
  countMarketplaceFilters,
  emptyMarketplaceFilters,
  type MarketplaceFilterState,
} from './MarketplaceFilter';
import { marketplaceService } from '@/services/marketplace.service';
import { queryKeys } from '@/lib/query-keys';
import { useDemoMode } from '@/contexts/DemoModeContext';
import type { ListingType } from '@/types';

export default function MarketplacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDemo } = useDemoMode();

  const initialType = searchParams.get('type');
  const [filters, setFilters] = useState<MarketplaceFilterState>({
    ...emptyMarketplaceFilters,
    search: searchParams.get('q') ?? '',
    listingTypes: initialType ? ([initialType] as ListingType[]) : [],
  });

  // Keep the URL in sync so searches are shareable and survive a refresh.
  useEffect(() => {
    const next = new URLSearchParams();
    if (filters.search) next.set('q', filters.search);
    if (filters.listingTypes.length === 1) next.set('type', filters.listingTypes[0]);
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.search, filters.listingTypes]);

  const listingsQuery = useQuery({
    queryKey: queryKeys.marketplace.list(filters),
    queryFn: () =>
      marketplaceService.list({
        search: filters.search || undefined,
        categories: filters.categories.length ? filters.categories : undefined,
        conditions: filters.conditions.length ? filters.conditions : undefined,
        listingTypes: filters.listingTypes.length ? filters.listingTypes : undefined,
        location: filters.location || undefined,
        sort: filters.sort,
      }),
  });

  const locationsQuery = useQuery({
    queryKey: queryKeys.marketplace.locations,
    queryFn: () => marketplaceService.locations(),
  });

  const { data: allListings } = useQuery({
    queryKey: queryKeys.marketplace.list({}),
    queryFn: () => marketplaceService.list({}),
  });

  const listings = listingsQuery.data ?? [];
  const activeFilters = countMarketplaceFilters(filters);

  const counts = useMemo(() => {
    const source = allListings ?? [];
    return {
      total: source.length,
      exchange: source.filter((listing) => listing.listingType === 'Exchange').length,
      donation: source.filter((listing) => listing.listingType === 'Donation').length,
      repair: source.filter((listing) => listing.listingType === 'Repair').length,
    };
  }, [allListings]);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Marketplace' }]}
        title="Fashion Finds a New Life Here"
        description="Exchange what you have stopped wearing, donate what someone else needs, resell with honest condition notes, or book a repair with a local mender."
        actions={
          <ButtonLink to="/app/marketplace/new">
            <Plus className="h-4 w-4" aria-hidden />
            Create listing
          </ButtonLink>
        }
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone="neutral" size="md">
            <ShoppingBag className="h-3 w-3" aria-hidden />
            {counts.total} active listings
          </Badge>
          <Badge tone="forest" size="md">
            {counts.exchange} exchange
          </Badge>
          <Badge tone="sky" size="md">
            {counts.donation} donation
          </Badge>
          <Badge tone="peach" size="md">
            {counts.repair} repair
          </Badge>
          {isDemo && (
            <Badge tone="peach" size="md">
              Sample marketplace data
            </Badge>
          )}
        </div>
      </PageHeader>

      <MarketplaceFilter
        filters={filters}
        onChange={setFilters}
        locations={locationsQuery.data ?? []}
        resultCount={listings.length}
        total={counts.total}
      />

      {listingsQuery.isLoading ? (
        <SkeletonGrid count={8} />
      ) : listingsQuery.isError ? (
        <ErrorState
          title="Listings could not be loaded"
          description="There was a problem fetching the marketplace."
          onRetry={() => void listingsQuery.refetch()}
        />
      ) : listings.length === 0 ? (
        activeFilters > 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title={
              filters.location
                ? `Nothing available in “${filters.location}”`
                : 'No listings match your filters'
            }
            description={
              filters.location
                ? 'Nobody has listed anything there yet. Type a broader area — a city instead of a street — or clear the location to see everything.'
                : 'Try a broader search, a different listing type, or clear your filters to see everything available.'
            }
            action={
              filters.location
                ? { label: 'Search all locations', onClick: () => setFilters({ ...filters, location: '' }) }
                : { label: 'Clear filters', onClick: () => setFilters(emptyMarketplaceFilters) }
            }
          />
        ) : (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="The marketplace is empty"
            description="No one has listed anything yet. Be the first — list a garment you no longer wear."
            action={{ label: 'Create a listing', to: '/app/marketplace/new' }}
          />
        )
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {listings.map((listing) => (
              <MarketplaceListingCard key={listing.id} listing={listing} />
            ))}
          </div>
          <p className="mt-5 text-center text-2xs text-muted-light">
            ReWear does not process payments or arrange delivery. Requests and handovers are
            coordinated between members and recorded as transactions.
          </p>
        </>
      )}
    </div>
  );
}
