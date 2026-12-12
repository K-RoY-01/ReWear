import type { MarketplaceFilters, WardrobeFilters } from '@/types';

/** Centralised TanStack Query keys keep invalidation predictable. */
export const queryKeys = {
  auth: ['auth', 'me'] as const,
  wardrobe: {
    all: ['wardrobe'] as const,
    list: (filters: WardrobeFilters = {}) => ['wardrobe', 'list', filters] as const,
    detail: (id: string) => ['wardrobe', 'detail', id] as const,
    options: ['wardrobe', 'options'] as const,
  },
  outfits: {
    all: ['outfits'] as const,
    list: ['outfits', 'list'] as const,
    detail: (id: string) => ['outfits', 'detail', id] as const,
  },
  marketplace: {
    all: ['marketplace'] as const,
    list: (filters: MarketplaceFilters = {}) => ['marketplace', 'list', filters] as const,
    detail: (id: string) => ['marketplace', 'detail', id] as const,
    mine: ['marketplace', 'mine'] as const,
    locations: ['marketplace', 'locations'] as const,
  },
  requests: {
    all: ['requests'] as const,
    mine: ['requests', 'mine'] as const,
    forListing: (id: string) => ['requests', 'listing', id] as const,
  },
  transactions: ['transactions'] as const,
  deliveries: {
    all: ['deliveries'] as const,
    list: ['deliveries', 'list'] as const,
    summary: ['deliveries', 'summary'] as const,
  },
  sustainability: {
    all: ['sustainability'] as const,
    summary: ['sustainability', 'summary'] as const,
    activities: ['sustainability', 'activities'] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: ['notifications', 'list'] as const,
  },
  profile: ['profile'] as const,
};
