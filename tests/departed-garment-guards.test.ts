import { beforeEach, describe, expect, it, vi } from 'vitest';

// Force demo mode: the guards are exercised against the in-browser database, no server needed.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});
import { readDb, writeDb } from '@/services/demo/db';
import { requestService } from '@/services/request.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { marketplaceService } from '@/services/marketplace.service';
import { transactionService } from '@/services/transaction.service';
import { currentUserId, writeSession } from '@/services/session';
import type { ClothingItem, MarketplaceListing } from '@/types';

/**
 * Two holes found by walking the demo.
 *
 * An exchange was accepted with nothing offered, so the requester took the owner's garment and the
 * owner got nothing while their own item was retired. And a garment that had already been sold,
 * swapped or donated could still be worn and listed again, because the row survives in the wardrobe
 * for its history and nothing checked its status.
 *
 * Demo mode is used here because it needs no database; the API path applies the same rules in
 * `backend/src/services/`.
 */

function makeItem(id: string, ownerId: string, name: string, status = 'In wardrobe'): ClothingItem {
  return {
    id,
    ownerId,
    name,
    category: 'Shirts',
    color: 'Blue',
    colorFamily: 'Blue',
    pattern: 'Solid',
    style: ['Classic'],
    material: 'Cotton',
    condition: 'Good',
    imageUrl: `/uploads/${id}.jpg`,
    wearCount: 0,
    lifeCycleStatus: status,
    addedAt: new Date().toISOString(),
  } as unknown as ClothingItem;
}

function makeListing(id: string, sellerId: string, type: string): MarketplaceListing {
  return {
    id,
    title: 'A garment',
    description: 'Listed for a swap.',
    category: 'Shirts',
    condition: 'Good',
    listingType: type,
    location: 'Dhaka',
    images: [],
    sellerId,
    sellerName: 'Someone',
    status: 'Active',
    createdAt: new Date().toISOString(),
    views: 0,
  } as unknown as MarketplaceListing;
}

const payload = (overrides: Record<string, unknown> = {}) => ({
  title: 'Linen shirt',
  description: 'Barely worn, kept well.',
  category: 'Shirts' as const,
  condition: 'Good' as const,
  listingType: 'Exchange' as const,
  location: 'Dhaka',
  exchangePreference: 'Open to tops',
  images: ['https://example.test/shirt.jpg'],
  ...overrides,
});

describe('guards around garments that have left the wardrobe', () => {
  let me: string;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    const mine = readDb((db) => db.users[0].id);
    writeSession({ userId: mine, mode: 'demo', startedAt: new Date().toISOString() });
    me = currentUserId();
  });

  it('refuses to complete an exchange where one side brought nothing', async () => {
    const other = readDb((db) => db.users.find((user) => user.id !== me)!);
    writeDb((db) => {
      db.listings.unshift(makeListing('listing-empty-swap', other.id, 'Exchange'));
      db.listings[0].wardrobeItemId = 'their-shirt';
      db.wardrobe.push(makeItem('their-shirt', other.id, 'Their shirt', 'Listed'));
      db.requests.unshift({
        id: 'request-empty-swap',
        listingId: 'listing-empty-swap',
        requesterId: me,
        ownerId: other.id,
        offeredItemId: null,
        status: 'Accepted',
      } as never);
      db.transactions.unshift({
        id: 'txn-empty-swap',
        listingId: 'listing-empty-swap',
        requestId: 'request-empty-swap',
        type: 'Exchange',
        status: 'Active',
        ownerId: other.id,
        requesterId: me,
        participantIds: [other.id, me],
        participantNames: [other.name, 'Me'],
        listingTitle: 'Their shirt',
        startedAt: new Date().toISOString(),
      } as never);
    });

    await expect(transactionService.complete('txn-empty-swap')).rejects.toThrow(
      /cannot be completed|garment from each side/i,
    );

    // Nobody's wardrobe changed.
    expect(
      readDb((db) => db.wardrobe.find((item) => item.id === 'their-shirt')?.lifeCycleStatus),
    ).toBe('Listed');
  });

  it('accepts an exchange request once a garment is offered', async () => {
    const other = readDb((db) => db.users.find((user) => user.id !== me)!);
    writeDb((db) => {
      db.listings.unshift(makeListing('listing-swap-2', other.id, 'Exchange'));
      db.wardrobe.push(makeItem('my-shirt', me, 'My cotton shirt'));
    });

    const created = await requestService.create({
      listing: readDb((db) => db.listings.find((l) => l.id === 'listing-swap-2'))!,
      message: 'Swap for this?',
      offeredItemId: 'my-shirt',
    });

    expect(created.offeredItemId).toBe('my-shirt');
  });

  it('refuses to log a wear on a garment that has left the wardrobe', async () => {
    writeDb((db) => db.wardrobe.push(makeItem('sold-jeans', me, 'Sold jeans', 'Resold')));

    await expect(wardrobeService.recordWear('sold-jeans')).rejects.toThrow(/left your wardrobe/i);
    expect(readDb((db) => db.wardrobe.find((i) => i.id === 'sold-jeans')?.wearCount)).toBe(0);
  });

  it('still logs a wear on a garment the user owns', async () => {
    writeDb((db) => db.wardrobe.push(makeItem('kept-jeans', me, 'Kept jeans', 'In wardrobe')));

    await wardrobeService.recordWear('kept-jeans');
    expect(readDb((db) => db.wardrobe.find((i) => i.id === 'kept-jeans')?.wearCount)).toBe(1);
  });

  it('refuses to list a garment that has already left the wardrobe', async () => {
    writeDb((db) => db.wardrobe.push(makeItem('donated-coat', me, 'Donated coat', 'Donated')));

    await expect(
      marketplaceService.create(payload({ wardrobeItemId: 'donated-coat' }) as never, {
        id: me,
        name: 'Me',
      }),
    ).rejects.toThrow(/left your wardrobe/i);

    // Nothing was published for it.
    expect(
      readDb((db) => db.listings.filter((listing) => listing.wardrobeItemId === 'donated-coat')),
    ).toHaveLength(0);
  });
});
