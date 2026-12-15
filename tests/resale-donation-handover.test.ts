import { beforeEach, describe, expect, it, vi } from 'vitest';

// Force demo mode: the handover is exercised against the in-browser database, no server needed.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});
import { readDb, writeDb } from '@/services/demo/db';
import { transactionService } from '@/services/transaction.service';
import { currentUserId, writeSession } from '@/services/session';
import type { ClothingItem, CircularTransaction } from '@/types';

/**
 * Regression: only an exchange moved the garment between wardrobes. A completed sale or donation
 * relabelled the giver's row and left the receiver with nothing, so the transaction claimed an
 * outcome that never reached the person it was for.
 *
 * Demo mode is used here because it needs no database; the API path performs the same handover in
 * `backend/src/services/transaction.service.ts`.
 */
function makeItem(id: string, ownerId: string, name: string): ClothingItem {
  return {
    id,
    ownerId,
    name,
    category: 'Shirts',
    color: 'Blue',
    colorFamily: 'Blue',
    pattern: 'Solid',
    style: ['Casual'],
    material: 'Cotton',
    condition: 'Good',
    imageUrl: `/uploads/${id}.jpg`,
    wearCount: 4,
    lifeCycleStatus: 'Listed',
    addedAt: new Date().toISOString(),
  } as unknown as ClothingItem;
}

type Handover = {
  id: string;
  listingId: string;
  sourceItemId: string;
  type: 'Resale Interest' | 'Donation';
  needsDelivery: boolean;
};

/** A transaction where `me` is the giver and the other seeded user is the receiver. */
function arrange(handover: Handover, me: string) {
  writeDb((db) => {
    const other = db.users.find((user) => user.id !== me) ?? db.users[0];

    db.wardrobe.push(makeItem(handover.sourceItemId, me, 'Linen Shirt'));

    db.listings.unshift({
      id: handover.listingId,
      sellerId: me,
      title: 'Linen Shirt',
      wardrobeItemId: handover.sourceItemId,
      status: 'Active',
    } as never);

    db.transactions.unshift({
      id: handover.id,
      listingId: handover.listingId,
      type: handover.type,
      status: 'Active',
      ownerId: me,
      requesterId: other.id,
      participantIds: [me, other.id],
      participantNames: ['Me', 'Other'],
      listingTitle: 'Linen Shirt',
      startedAt: new Date().toISOString(),
    } as unknown as CircularTransaction);

    if (handover.needsDelivery) {
      db.deliveries.unshift({
        id: 'delivery-1',
        transactionId: handover.id,
        buyerId: other.id,
        sellerId: me,
        status: 'Dispatched',
        amount: 1200,
        currency: 'BDT',
        recipientName: 'Other',
        phone: '+8801700000000',
        addressLine1: '12 Road 5, Dhanmondi',
        city: 'Dhaka',
        createdAt: new Date().toISOString(),
      } as never);
    }
  });
}

describe('a completed sale or donation hands the garment over', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    const me = readDb((db) => db.users[0].id);
    writeSession({ userId: me, mode: 'demo', startedAt: new Date().toISOString() });
  });

  it('gives the buyer the garment and retires the seller’s row', async () => {
    const me = currentUserId();
    arrange(
      { id: 'txn-sale', listingId: 'listing-sale', sourceItemId: 'shirt-1', type: 'Resale Interest', needsDelivery: true },
      me,
    );

    // The buyer is the one who confirms a sale arrived.
    const buyerId = readDb((db) => db.users.find((user) => user.id !== me)!.id);
    writeSession({ userId: buyerId, mode: 'demo', startedAt: new Date().toISOString() });
    await transactionService.complete('txn-sale');

    const db = readDb((state) => state);
    const other = db.users.find((user) => user.id !== me) ?? db.users[0];
    const received = db.wardrobe.filter(
      (item) => item.ownerId === other.id && /^Purchased from/.test(item.notes ?? ''),
    );

    expect(received.length).toBeGreaterThan(0);
    expect(received.at(-1)?.name).toBe('Linen Shirt');
    expect(received.at(-1)?.lifeCycleStatus).toBe('In wardrobe');
    expect(db.wardrobe.find((item) => item.id === 'shirt-1')?.lifeCycleStatus).toBe('Resold');
  });

  it('gives the recipient the garment after a donation', async () => {
    const me = currentUserId();
    arrange(
      { id: 'txn-donation', listingId: 'listing-donation', sourceItemId: 'shirt-2', type: 'Donation', needsDelivery: false },
      me,
    );

    await transactionService.complete('txn-donation');

    const db = readDb((state) => state);
    const other = db.users.find((user) => user.id !== me) ?? db.users[0];
    const received = db.wardrobe.filter(
      (item) => item.ownerId === other.id && /donation/i.test(item.notes ?? ''),
    );

    expect(received.length).toBeGreaterThan(0);
    expect(received.at(-1)?.name).toBe('Linen Shirt');
    expect(received.at(-1)?.lifeCycleStatus).toBe('In wardrobe');
    expect(db.wardrobe.find((item) => item.id === 'shirt-2')?.lifeCycleStatus).toBe('Donated');
  });

  it('leaves the giver without a wearable duplicate of what they handed over', async () => {
    const me = currentUserId();
    arrange(
      { id: 'txn-sale-2', listingId: 'listing-sale-2', sourceItemId: 'shirt-3', type: 'Resale Interest', needsDelivery: true },
      me,
    );

    const buyerId = readDb((db) => db.users.find((user) => user.id !== me)!.id);
    writeSession({ userId: buyerId, mode: 'demo', startedAt: new Date().toISOString() });
    await transactionService.complete('txn-sale-2');

    const mine = readDb((db) => db.wardrobe.filter((item) => item.ownerId === me && item.id === 'shirt-3'));
    expect(mine).toHaveLength(1);
    expect(mine[0].lifeCycleStatus).toBe('Resold');
  });
});
