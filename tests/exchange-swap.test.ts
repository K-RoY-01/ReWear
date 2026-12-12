import { beforeEach, describe, expect, it, vi } from 'vitest';

// Force demo mode: the swap is exercised against the in-browser database, no server needed.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});
import { readDb, writeDb } from '@/services/demo/db';
import { transactionService } from '@/services/transaction.service';
import { currentUserId, writeSession } from '@/services/session';
import type { ClothingItem, CircularTransaction } from '@/types';

/**
 * Regression: completing an exchange only relabelled the owner's garment. The bag stayed in the
 * seller's wardrobe and the other person received nothing — an exchange that transfers nothing.
 *
 * Demo mode is used here because it needs no database; the API path performs the same swap in
 * `backend/src/services/transaction.service.ts`.
 */
function makeItem(id: string, ownerId: string, name: string): ClothingItem {
  return {
    id,
    ownerId,
    name,
    category: 'Bags',
    color: 'Tan',
    colorFamily: 'Brown',
    pattern: 'Solid',
    style: ['Casual'],
    material: 'Leather',
    condition: 'Good',
    imageUrl: `/uploads/${id}.jpg`,
    wearCount: 3,
    lifeCycleStatus: 'Listed',
    addedAt: new Date().toISOString(),
  } as unknown as ClothingItem;
}

describe('exchange transfers garments between wardrobes', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    const me = readDb((db) => db.users[0].id);
    writeSession({ userId: me, mode: 'demo', startedAt: new Date().toISOString() });
  });

  it('gives each participant the other garment and retires both originals', async () => {
    const me = currentUserId() || 'user-me';

    writeDb((db) => {
      const other = db.users.find((user) => user.id !== me) ?? db.users[0];
      db.wardrobe.push(makeItem('bag-1', me, 'Leather Tote Bag'));
      db.wardrobe.push(makeItem('jeans-1', other.id, 'Denim Pants'));

      db.listings.unshift({
        id: 'listing-1',
        sellerId: me,
        title: 'Leather Tote Bag',
        wardrobeItemId: 'bag-1',
        status: 'Active',
      } as never);

      db.requests.unshift({
        id: 'request-1',
        listingId: 'listing-1',
        requesterId: other.id,
        ownerId: me,
        offeredItemId: 'jeans-1',
        status: 'Accepted',
      } as never);

      db.transactions.unshift({
        id: 'txn-1',
        listingId: 'listing-1',
        requestId: 'request-1',
        type: 'Exchange',
        status: 'Active',
        participantIds: [me, other.id],
        participantNames: ['Me', 'Other'],
        listingTitle: 'Leather Tote Bag',
        startedAt: new Date().toISOString(),
      } as unknown as CircularTransaction);
    });

    await transactionService.complete('txn-1');

    const db = readDb((state) => state);
    const me2 = currentUserId() || 'user-me';
    const other = db.users.find((user) => user.id !== me2) ?? db.users[0];

    const myItems = db.wardrobe.filter((item) => item.ownerId === me2);
    const theirItems = db.wardrobe.filter((item) => item.ownerId === other.id);

    // I received the jeans; they kept their original row (now Exchanged).
    expect(myItems.some((item) => item.name === 'Denim Pants')).toBe(true);
    expect(theirItems.some((item) => item.name === 'Denim Pants')).toBe(true);

    // Both originals are retired, so neither still looks available for exchange.
    expect(db.wardrobe.find((item) => item.id === 'bag-1')?.lifeCycleStatus).toBe('Exchanged');
    expect(db.wardrobe.find((item) => item.id === 'jeans-1')?.lifeCycleStatus).toBe('Exchanged');

    // The received copy is wearable, not a listing.
    const received = myItems.find((item) => item.name === 'Denim Pants')!;
    expect(received.lifeCycleStatus).toBe('In wardrobe');
  });
});
