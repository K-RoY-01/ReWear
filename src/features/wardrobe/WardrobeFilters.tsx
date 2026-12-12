import { useState } from 'react';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Chip, Input, Select } from '@/components/forms/Field';
import { Badge } from '@/components/common/Badge';
import {
  CLOTHING_CATEGORIES,
  COLOR_FAMILIES,
  CONDITIONS,
  LIFE_CYCLE_STATUSES,
  type ClothingCategory,
  type ColorFamily,
  type Condition,
  type LifeCycleStatus,
  type WardrobeSort,
} from '@/types';
import { cn, toggleInArray } from '@/lib/utils';

export interface WardrobeFilterState {
  search: string;
  categories: ClothingCategory[];
  colorFamilies: ColorFamily[];
  conditions: Condition[];
  lifeCycleStatuses: LifeCycleStatus[];
  sort: WardrobeSort;
}

export const emptyWardrobeFilters: WardrobeFilterState = {
  search: '',
  categories: [],
  colorFamilies: [],
  conditions: [],
  lifeCycleStatuses: [],
  sort: 'recent',
};

export function countActiveFilters(filters: WardrobeFilterState) {
  return (
    filters.categories.length +
    filters.colorFamilies.length +
    filters.conditions.length +
    filters.lifeCycleStatuses.length +
    (filters.search ? 1 : 0)
  );
}

export interface WardrobeFiltersProps {
  filters: WardrobeFilterState;
  onChange: (filters: WardrobeFilterState) => void;
  view: 'grid' | 'list';
  onViewChange: (view: 'grid' | 'list') => void;
  total?: number;
  shown?: number;
}

export function WardrobeFilters({
  filters,
  onChange,
  view,
  onViewChange,
  total,
  shown,
}: WardrobeFiltersProps) {
  const [expanded, setExpanded] = useState(false);
  const activeCount = countActiveFilters(filters);

  return (
    <div className="surface mb-5 p-3.5 sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex-1">
          <label htmlFor="wardrobe-search" className="sr-only">
            Search your wardrobe
          </label>
          <Input
            id="wardrobe-search"
            value={filters.search}
            onChange={(event) => onChange({ ...filters, search: event.target.value })}
            placeholder="Search by name, brand, colour…"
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

        <div className="flex items-center gap-2">
          <Button
            variant={expanded ? 'subtle' : 'outline'}
            size="md"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls="wardrobe-filter-panel"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            Filters
            {activeCount > 0 && (
              <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-forest px-1 text-2xs font-semibold text-white">
                {activeCount}
              </span>
            )}
          </Button>

          <div className="flex rounded-full border border-line-strong bg-white p-0.5" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => onViewChange('grid')}
              aria-pressed={view === 'grid'}
              className={cn(
                'grid h-8 w-8 place-items-center rounded-full transition-colors focus-ring',
                view === 'grid' ? 'bg-forest text-white' : 'text-muted hover:text-ink',
              )}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => onViewChange('list')}
              aria-pressed={view === 'list'}
              className={cn(
                'grid h-8 w-8 place-items-center rounded-full transition-colors focus-ring',
                view === 'list' ? 'bg-forest text-white' : 'text-muted hover:text-ink',
              )}
              aria-label="List view"
            >
              <List className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <div id="wardrobe-filter-panel" className="mt-4 space-y-4 border-t border-line pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="sort" className="field-label">
                Sort by
              </label>
              <Select
                id="sort"
                value={filters.sort}
                onChange={(event) =>
                  onChange({ ...filters, sort: event.target.value as WardrobeSort })
                }
              >
                <option value="recent">Recently added</option>
                <option value="oldest">Oldest first</option>
                <option value="name">Name A–Z</option>
                <option value="most-worn">Most worn</option>
                <option value="least-worn">Least worn</option>
              </Select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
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
          </div>

          <div>
            <span className="field-label">Colour family</span>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_FAMILIES.map((colour) => (
                <Chip
                  key={colour}
                  active={filters.colorFamilies.includes(colour)}
                  onClick={() =>
                    onChange({
                      ...filters,
                      colorFamilies: toggleInArray(filters.colorFamilies, colour),
                    })
                  }
                >
                  {colour}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <span className="field-label">Lifecycle status</span>
            <div className="flex flex-wrap gap-1.5">
              {LIFE_CYCLE_STATUSES.map((status) => (
                <Chip
                  key={status}
                  active={filters.lifeCycleStatuses.includes(status)}
                  onClick={() =>
                    onChange({
                      ...filters,
                      lifeCycleStatuses: toggleInArray(filters.lifeCycleStatuses, status),
                    })
                  }
                >
                  {status}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-xs text-muted">
              {typeof shown === 'number' && typeof total === 'number'
                ? `Showing ${shown} of ${total} items`
                : 'Filter your wardrobe'}
            </p>
            <Button variant="ghost" size="sm" onClick={() => onChange(emptyWardrobeFilters)}>
              Reset filters
            </Button>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
        <Chip active={filters.categories.length === 0} onClick={() => onChange({ ...filters, categories: [] })}>
          All categories
        </Chip>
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
        {activeCount > 0 && (
          <Badge tone="forest" className="ml-auto">
            {activeCount} active
          </Badge>
        )}
      </div>
    </div>
  );
}
