import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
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

        <LocationSearch
          value={filters.location}
          options={locations}
          onChange={(location) => onChange({ ...filters, location })}
        />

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
        {filters.location && (
          <Chip active onClick={() => onChange({ ...filters, location: '' })}>
            <MapPin className="h-3 w-3" aria-hidden />
            {filters.location}
            <X className="h-3 w-3" aria-hidden />
          </Chip>
        )}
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

/**
 * Location search.
 *
 * This used to be a `<select>` of exact location strings, which is a chooser, not a search: you
 * could not type "dhaka" to see everything in Dhaka. The filter itself was already a
 * case-insensitive "contains" on both the API and the demo adapter, so the control now matches that —
 * free text filters as you type, and the suggestions are just the known locations that contain it.
 */
function LocationSearch({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (location: string) => void;
}) {
  const listId = useId();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Keep the field in step when the filter is cleared from elsewhere (the chip, or "Reset all").
  useEffect(() => {
    setQuery(value);
  }, [value]);

  // Clicking anywhere else closes the suggestion list without discarding what was typed.
  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options.slice(0, 8);
    return options
      .filter((location) => location.toLowerCase().includes(needle))
      .slice(0, 8);
  }, [options, query]);

  function commit(location: string) {
    setQuery(location);
    onChange(location);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor="market-location" className="sr-only">
        Search by location
      </label>
      <Input
        id="market-location"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches[highlighted] ? `${listId}-option-${highlighted}` : undefined
        }
        value={query}
        placeholder="City or area — e.g. Dhaka"
        leadingIcon={<MapPin className="h-4 w-4" />}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlighted(0);
          setOpen(true);
          // Typing filters immediately; the API matches on "contains", so a partial word is enough.
          onChange(event.target.value);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setHighlighted((index) => Math.min(index + 1, matches.length - 1));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlighted((index) => Math.max(index - 1, 0));
          } else if (event.key === 'Enter' && open && matches[highlighted]) {
            event.preventDefault();
            commit(matches[highlighted]);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
        trailingSlot={
          query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                onChange('');
                setOpen(false);
              }}
              className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-cream-deep hover:text-ink focus-ring"
              aria-label="Clear location"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : undefined
        }
      />

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Known locations"
          className="absolute z-20 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border border-line bg-white p-1 shadow-lg"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => commit('')}
              className="w-full rounded-lg px-2.5 py-1.5 text-left text-[0.8125rem] text-muted hover:bg-cream"
            >
              All locations
            </button>
          </li>
          {matches.length === 0 && query.trim() && (
            <li className="px-2.5 py-1.5 text-[0.8125rem] text-muted">
              No saved location matches “{query.trim()}” — it will still be searched.
            </li>
          )}
          {matches.map((location, index) => (
            <li key={location}>
              <button
                type="button"
                id={`${listId}-option-${index}`}
                role="option"
                aria-selected={location === value}
                onMouseEnter={() => setHighlighted(index)}
                onClick={() => commit(location)}
                className={
                  index === highlighted
                    ? 'w-full rounded-lg bg-forest-50 px-2.5 py-1.5 text-left text-[0.8125rem] font-medium text-forest-900'
                    : 'w-full rounded-lg px-2.5 py-1.5 text-left text-[0.8125rem] hover:bg-cream'
                }
              >
                {location}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
