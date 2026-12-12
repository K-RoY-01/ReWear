/** Shared payload + filter types for the marketplace service. */
export type {
  ClothingItem,
  MarketplaceFilters,
  MarketplaceListing,
  MarketplaceSort,
} from '@/types';

import type { ClothingCategory, Condition, ListingType } from '@/types';

export interface ListingFormPayload {
  title: string;
  description: string;
  category: ClothingCategory;
  condition: Condition;
  listingType: ListingType;
  location: string;
  price?: number;
  exchangePreference?: string;
  donationNote?: string;
  repairServiceType?: string;
  repairTurnaround?: string;
  size?: string;
  brand?: string;
  images: string[];
  wardrobeItemId?: string | null;
}
