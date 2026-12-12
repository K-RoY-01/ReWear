import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Chip, Input, Select } from '@/components/forms/Field';
import {
  CLOTHING_CATEGORIES,
  CONDITIONS,
  LISTING_TYPES,
  type ClothingCategory,
  type Condition,
  type ListingType,
  type MarketplaceSort,
} from '@/types';
import { toggleInArray } from '@/lib/utils';

export interface MarketplaceFilterState {
  search: string;
  categories: ClothingCategory[];
  conditions: Condition[];
  listingTypes: ListingType[];
  location: string;
  sort: MarketplaceSort;
}

export const emptyMarketplaceFilters: MarketplaceFilterState = {
  search: '',
  categories: [],
  conditions: [],
  listingTypes: [],
  location: '',
  sort: 'newest',
};

export function countMarketplaceFilters(filters: MarketplaceFilterState) {
  return (
    filters.categories.length +
    filters.conditions.length +
    filters.listingTypes.length +
    (filters.search ? 1 : 0) +
    (filters.location ? 1 : 0)
  );
}

export function MarketplaceFilter({
  filters,
  onChange,
  locations,
  resultCount,
  total,
}: {
  filters: MarketplaceFilterState;
  onChange: (filters: MarketplaceFilterState) => void;
  locations: string[];
  resultCount: number;
  total: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const active = countMarketplaceFilters(filters);

  return (
    <div className="surface mb-5 p-3.5 sm:p-4">
      <div className="grid gap-2.5 lg:grid-cols-[1.6fr_1fr_1fr_auto]">
        <div>
          <label htmlFor="market-search" className="sr-only">
            Search listings
          </label>
          <Input
            id="market-search"
            value={filters.search}
            onChange={(event) => onChange({ ...filters, search: event.target.value })}
            placeholder="Search listings by title, brand or description…"
            leadingIcon={<Search className="h-4 w-4" />}
            trailingSlot={
              filters.search ? (
                <button
                  type="button"
                  onClick={() => onChange({ ...filters, search: '' })}
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-cream-deep hover:text-ink focus-ring"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              ) : undefined
            }
          />
        </div>

        <div>
          <label htmlFor="market-location" className="sr-only">
            Filter by location
          </label>
          <Select
            id="market-location"
            value={filters.location}
            onChange={(event) => onChange({ ...filters, location: event.target.value })}
          >
            <option value="">All locations</option>
            {locations.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="market-sort" className="sr-only">
            Sort listings
          </label>
          <Select
            id="market-sort"
            value={filters.sort}
            onChange={(event) => onChange({ ...filters, sort: event.target.value as MarketplaceSort })}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="condition">Best condition</option>
          </Select>
        </div>

        <Button
          variant={expanded ? 'subtle' : 'outline'}
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls="market-filter-panel"
          className="lg:w-auto"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          Filters
          {active > 0 && (
            <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-forest px-1 text-2xs font-semibold text-white">
              {active}
            </span>
          )}
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
        <Chip active={filters.listingTypes.length === 0} onClick={() => onChange({ ...filters, listingTypes: [] })}>
          All types
        </Chip>
        {LISTING_TYPES.map((type) => (
          <Chip
            key={type}
            active={filters.listingTypes.includes(type)}
            onClick={() =>
              onChange({ ...filters, listingTypes: toggleInArray(filters.listingTypes, type) })
            }
          >
            {type === 'Sale' ? 'Sale / Resale' : type}
          </Chip>
        ))}
        <span className="ml-auto text-xs text-muted">
          {resultCount} of {total} listings
        </span>
      </div>

      {expanded && (
        <div id="market-filter-panel" className="mt-3 space-y-3.5 border-t border-line pt-3.5">
          <div>
            <span className="field-label">Category</span>
            <div className="flex flex-wrap gap-1.5">
              {CLOTHING_CATEGORIES.map((category) => (
                <Chip
                  key={category}
                  active={filters.categories.includes(category)}
                  onClick={() =>
                    onChange({ ...filters, categories: toggleInArray(filters.categories, category) })
                  }
                >
                  {category}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <span className="field-label">Condition</span>
            <div className="flex flex-wrap gap-1.5">
              {CONDITIONS.map((condition) => (
                <Chip
                  key={condition}
                  active={filters.conditions.includes(condition)}
                  onClick={() =>
                    onChange({ ...filters, conditions: toggleInArray(filters.conditions, condition) })
                  }
                >
                  {condition}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-line pt-3">
            <p className="text-xs text-muted">Filters apply instantly to the listing grid.</p>
            <Button variant="ghost" size="sm" onClick={() => onChange(emptyMarketplaceFilters)}>
              Reset all filters
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
