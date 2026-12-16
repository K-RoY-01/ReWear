import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints, type PaginatedListings } from '@/services/http/endpoints';
import { DEPARTED_LIFE_CYCLE_STATUSES } from '@/types';
import { latency, readDb, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type {
  ClothingItem,
  MarketplaceFilters,
  MarketplaceListing,
  ListingFormPayload,
} from '@/services/listing-types';

export type { ListingFormPayload };

const CONDITION_ORDER: Record<string, number> = {
  'New with tags': 0,
  Excellent: 1,
  Good: 2,
  Fair: 3,
  Worn: 4,
};

function applyFilters(listings: MarketplaceListing[], filters: MarketplaceFilters): MarketplaceListing[] {
  const search = filters.search?.trim().toLowerCase();
  const result = listings.filter((listing) => {
    if (filters.status && listing.status !== filters.status) return false;
    if (filters.sellerId && listing.sellerId !== filters.sellerId) return false;
    if (
      search &&
      ![listing.title, listing.description, listing.category, listing.location, listing.sellerName, listing.brand ?? '']
        .join(' ')
        .toLowerCase()
        .includes(search)
    ) {
      return false;
    }
    if (filters.categories?.length && !filters.categories.includes(listing.category)) return false;
    if (filters.conditions?.length && !filters.conditions.includes(listing.condition)) return false;
    if (filters.listingTypes?.length && !filters.listingTypes.includes(listing.listingType)) return false;
    if (filters.location && !listing.location.toLowerCase().includes(filters.location.toLowerCase()))
      return false;
    if (filters.minPrice !== undefined && (listing.price ?? 0) < filters.minPrice) return false;
    if (filters.maxPrice !== undefined && (listing.price ?? 0) > filters.maxPrice) return false;
    return true;
  });

  switch (filters.sort) {
    case 'oldest':
      return result.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    case 'price-low':
      return result.sort(
        (a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER),
      );
    case 'price-high':
      return result.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    case 'condition':
      return result.sort(
        (a, b) => (CONDITION_ORDER[a.condition] ?? 9) - (CONDITION_ORDER[b.condition] ?? 9),
      );
    default:
      return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

export const marketplaceService = {
  async list(filters: MarketplaceFilters = {}): Promise<MarketplaceListing[]> {
    if (!config.isDemo) {
      // The API returns { items, pagination }; the UI renders a flat list, so the
      // first page (or all rows via a large pageSize) is unwrapped here.
      const response = await apiClient.get<PaginatedListings<MarketplaceListing>>(
        endpoints.marketplace.listings,
        {
          search: filters.search,
          category: filters.categories?.join(','),
          condition: filters.conditions?.join(','),
          type: filters.listingTypes?.join(','),
          location: filters.location,
          sort: filters.sort,
          status: filters.status,
          // The marketplace grid filters client-side after a single fetch.
          pageSize: 48,
        },
      );
      return resolveAssetUrl(response.items);
    }
    await latency();
    return writeDb((db) =>
      applyFilters(
        db.listings,
        { status: 'Active', ...filters },
      ),
    );
  },

  async listMine(): Promise<MarketplaceListing[]> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.get<MarketplaceListing[]>(endpoints.marketplace.mine),
      );
    }
    await latency();
    return writeDb((db) =>
      db.listings
        .filter((listing) => listing.sellerId === currentUserId())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  },

  async get(id: string): Promise<MarketplaceListing | null> {
    if (!config.isDemo) {
      try {
        return resolveAssetUrl(
          await apiClient.get<MarketplaceListing>(endpoints.marketplace.detail(id)),
        );
      } catch (error) {
        if (error instanceof Error && 'status' in error && (error as { status: number }).status === 404) {
          return null;
        }
        throw error;
      }
    }
    await latency();
    return writeDb((db) => db.listings.find((listing) => listing.id === id) ?? null);
  },

  async create(payload: ListingFormPayload, seller: { id: string; name: string }): Promise<MarketplaceListing> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.post<MarketplaceListing>(endpoints.marketplace.listings, payload),
      );
    }
    await latency();
    /*
     * A garment that has already been sold, swapped, donated or recycled cannot go back on the
     * marketplace: the row exists so the history reads correctly, not so it can be offered again.
     */
    if (payload.wardrobeItemId) {
      const source = readDb((db) =>
        db.wardrobe.find(
          (entry) => entry.id === payload.wardrobeItemId && entry.ownerId === seller.id,
        ),
      );
      if (source && DEPARTED_LIFE_CYCLE_STATUSES.includes(source.lifeCycleStatus)) {
        throw new Error(
          `“${source.name}” has already left your wardrobe, so it cannot be listed again.`,
        );
      }
    }
    const listing: MarketplaceListing = {
      id: uid('list'),
      title: payload.title,
      description: payload.description,
      category: payload.category,
      condition: payload.condition,
      listingType: payload.listingType,
      size: payload.size,
      brand: payload.brand,
      images: payload.images,
      price: payload.listingType === 'Sale' ? Number(payload.price ?? 0) : null,
      currency: 'BDT',
      exchangePreference: payload.listingType === 'Exchange' ? payload.exchangePreference : undefined,
      donationNote: payload.listingType === 'Donation' ? payload.donationNote : undefined,
      repairDetails:
        payload.listingType === 'Repair'
          ? {
              serviceType: payload.repairServiceType ?? 'Repair service',
              turnaround: payload.repairTurnaround || 'To be confirmed',
              includes: [],
            }
          : null,
      location: payload.location,
      sellerId: seller.id,
      sellerName: seller.name,
      sellerRating: 4.7,
      status: 'Active',
      createdAt: nowIso(),
      wardrobeItemId: payload.wardrobeItemId ?? null,
      views: 0,
    };
    writeDb((db) => {
      db.listings.unshift(listing);
      if (payload.wardrobeItemId) {
        const item = db.wardrobe.find((entry) => entry.id === payload.wardrobeItemId);
        if (item) item.lifeCycleStatus = 'Listed';
      }
      db.notifications.unshift({
        id: uid('notif'),
        ownerId: currentUserId(),
        type: 'listing',
        title: 'Listing published',
        message: `“${listing.title}” is now live in the marketplace.`,
        createdAt: nowIso(),
        read: false,
        href: `/app/marketplace/${listing.id}`,
      });
      return true;
    });
    return listing;
  },

  async update(id: string, payload: Partial<ListingFormPayload>): Promise<MarketplaceListing> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<MarketplaceListing>(endpoints.marketplace.detail(id), payload),
      );
    }
    await latency();
    return writeDb((db) => {
      const listing = db.listings.find((entry) => entry.id === id);
      if (!listing) throw new Error('That listing no longer exists.');
      if (listing.sellerId !== currentUserId()) throw new Error('You can only edit your own listings.');
      Object.assign(listing, {
        ...payload,
        price: payload.listingType === 'Sale' ? Number(payload.price ?? listing.price ?? 0) : listing.price,
        id: listing.id,
        sellerId: listing.sellerId,
      });
      return { ...listing };
    });
  },

  async setStatus(id: string, status: MarketplaceListing['status']): Promise<MarketplaceListing> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<MarketplaceListing>(endpoints.marketplace.status(id), { status }),
      );
    }
    await latency();
    return writeDb((db) => {
      const listing = db.listings.find((entry) => entry.id === id);
      if (!listing) throw new Error('That listing no longer exists.');
      if (listing.sellerId !== currentUserId()) throw new Error('You can only manage your own listings.');
      listing.status = status;
      return { ...listing };
    });
  },

  async remove(id: string): Promise<void> {
    if (!config.isDemo) {
      await apiClient.delete(endpoints.marketplace.detail(id));
      return;
    }
    await latency();
    writeDb((db) => {
      const listing = db.listings.find((entry) => entry.id === id);
      if (!listing) return true;
      if (listing.sellerId !== currentUserId()) throw new Error('You can only remove your own listings.');
      db.listings = db.listings.filter((entry) => entry.id !== id);
      return true;
    });
  },

  async registerView(id: string): Promise<void> {
    if (!config.isDemo) return;
    writeDb((db) => {
      const listing = db.listings.find((entry) => entry.id === id);
      if (listing) listing.views += 1;
      return true;
    });
  },

  /** Locations present in the data, used by the location filter. */
  async locations(): Promise<string[]> {
    if (!config.isDemo) return apiClient.get<string[]>(endpoints.marketplace.locations);
    return writeDb((db) => Array.from(new Set(db.listings.map((listing) => listing.location))).sort());
  },
};

/** Suggests a listing draft from a wardrobe item so the two stay linked. */
export function draftListingFromItem(item: ClothingItem): Partial<ListingFormPayload> {
  return {
    title: item.name,
    description: item.notes ?? '',
    category: item.category,
    condition: item.condition,
    images: [item.imageUrl],
    size: item.size,
    brand: item.brand,
    wardrobeItemId: item.id,
    location: 'Dhaka, Bangladesh',
  };
}
