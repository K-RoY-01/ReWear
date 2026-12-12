import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A listing form that says "USD" while the listing page says "BDT" is worse than either one alone:
 * the number the seller typed means nothing until the next page. ReWear is Bangladesh-only, every
 * price is taka (the Postgres column defaults to 'BDT'), so the whole path must agree.
 */
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return {
    ...actual,
    config: {
      ...actual.config,
      isDemo: true,
      demo: { ...actual.config.demo, latencyMs: { min: 0, max: 0 }, storageKey: 'rewear.test.currency' },
    },
  };
});

import { formatCurrency } from '@/lib/utils';
import { getDb, resetDb, writeDb } from '@/services/demo/db';
import { marketplaceService } from '@/services/marketplace.service';
import type { MarketplaceListing } from '@/types';

describe('listing currency', () => {
  beforeEach(() => {
    localStorage.clear();
    resetDb();
  });

  it('formats a price as taka, not dollars', () => {
    expect(formatCurrency(300)).toContain('BDT');
    expect(formatCurrency(300)).not.toContain('$');
  });

  it('stores a new sale listing in BDT', async () => {
    const created = await marketplaceService.create(
      {
        title: 'White shirt',
        description: 'Received in an exchange with Rahim Chowdhury.',
        category: 'Shirts',
        condition: 'Good',
        listingType: 'Sale',
        size: 'L',
        location: 'Dhaka, Bangladesh',
        price: 300,
        images: [],
        imagesToAttach: [],
        itemId: '',
      } as never,
      { id: 'user_ayesha', name: 'Ayesha Rahman' },
    );

    expect(created.currency).toBe('BDT');
    expect(getDb().listings.find((listing) => listing.id === created.id)?.currency).toBe('BDT');
  });

  it('relabels a listing stored earlier with the old hardcoded USD', () => {
    writeDb((db) => {
      const legacy = db.listings[0] as MarketplaceListing;
      legacy.price = 300;
      legacy.currency = 'USD';
    });
    // Drop the in-memory copy so the next read goes through the loader, as on a fresh page load.
    vi.resetModules();
    return import('@/services/demo/db').then((fresh) => {
      const reloaded = fresh.getDb().listings.find((listing) => listing.id === getDb().listings[0].id);
      expect(reloaded?.currency).toBe('BDT');
    });
  });
});
