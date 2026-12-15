import { beforeEach, describe, expect, it, vi } from 'vitest';

// Force demo mode: the handover is exercised against the in-browser database, no server needed.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});
import { readDb, writeDb } from '@/services/demo/db';
import { transactionService } from '@/services/transaction.service';
import { writeSession } from '@/services/session';
import type { CircularTransaction } from '@/types';

/**
 * Regression: a sale closed the moment either side said it had happened. The buyer could mark an
 * order delivered on the seller's behalf, and once it was delivered there was no way back.
 *
 * The rule now: seller marks it dispatched, buyer confirms receipt, and only that second step closes
 * the sale. A buyer who declines returns the garment instead.
 *
 * Demo mode is used here because it needs no database; the API path applies the same rules in
 * `backend/src/services/transaction.service.ts`.
 */

const asUser = (id: string) =>
  writeSession({ userId: id, mode: 'demo', startedAt: new Date().toISOString() });

type Arrangement = { sellerId: string; buyerId: string; transactionId: string };

/** A sale with the buyer's delivery already booked, in `status`. */
function arrangeSale(name: string, status: 'Due' | 'Dispatched'): Arrangement {
  return writeDb((db) => {
    const seller = db.users[0];
    const buyer = db.users[1];
    const transactionId = `txn-${name}`;

    db.listings.unshift({
      id: `listing-${name}`,
      sellerId: seller.id,
      title: name,
      status: 'Pending',
      listingType: 'Sale',
      price: 1500,
      currency: 'BDT',
    } as never);

    db.transactions.unshift({
      id: transactionId,
      listingId: `listing-${name}`,
      type: 'Resale Interest',
      status: 'Active',
      ownerId: seller.id,
      requesterId: buyer.id,
      participantIds: [seller.id, buyer.id],
      participantNames: [seller.name, buyer.name],
      listingTitle: name,
      startedAt: new Date().toISOString(),
    } as unknown as CircularTransaction);

    db.deliveries.unshift({
      id: `del-${name}`,
      transactionId,
      listingId: `listing-${name}`,
      buyerId: buyer.id,
      sellerId: seller.id,
      amount: 1500,
      currency: 'BDT',
      status,
      recipientName: buyer.name,
      phone: '+8801712345678',
      addressLine1: 'House 12, Road 5, Dhanmondi',
      city: 'Dhaka',
      createdAt: new Date().toISOString(),
    } as never);

    return { sellerId: seller.id, buyerId: buyer.id, transactionId };
  });
}

const deliveryFor = (transactionId: string) =>
  readDb((db) => db.deliveries.find((entry) => entry.transactionId === transactionId));

describe('a sale is closed by the buyer, not by whoever clicks first', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('refuses completion until the seller has dispatched the order', async () => {
    const { buyerId, transactionId } = arrangeSale('Undispatched Lamp', 'Due');
    asUser(buyerId);

    await expect(transactionService.complete(transactionId)).rejects.toThrow(/not dispatched/i);
  });

  it('lets the seller dispatch, and refuses to let the seller confirm receipt', async () => {
    const { sellerId, transactionId } = arrangeSale('Dispatched Kettle', 'Due');

    asUser(sellerId);
    await transactionService.dispatch(transactionId);
    expect(deliveryFor(transactionId)?.status).toBe('Dispatched');

    await expect(transactionService.complete(transactionId)).rejects.toThrow(/only the buyer/i);
  });

  it('closes the sale when the buyer confirms, and hands the garment over', async () => {
    const { buyerId, transactionId } = arrangeSale('Confirmed Rug', 'Dispatched');
    asUser(buyerId);

    const completed = await transactionService.complete(transactionId);

    expect(completed.status).toBe('Completed');
    expect(deliveryFor(transactionId)?.status).toBe('Delivered');
  });

  it('returns the garment when the buyer declines a dispatched order', async () => {
    const { sellerId, buyerId, transactionId } = arrangeSale('Declined Chair', 'Dispatched');

    asUser(buyerId);
    const cancelled = await transactionService.cancel(transactionId);

    expect(cancelled.status).toBe('Cancelled');
    expect(deliveryFor(transactionId)?.status).toBe('Returned');

    // The garment never left the seller, and the listing goes back up.
    const mine = readDb((db) => db.wardrobe.filter((item) => item.ownerId === sellerId));
    expect(mine.some((item) => item.name === 'Declined Chair')).toBe(false);

    const listing = readDb((db) =>
      db.listings.find((entry) => entry.id === `listing-Declined Chair`),
    );
    expect(listing?.status).toBe('Active');

    // A second attempt to close it is refused: the transaction is closed.
    await expect(transactionService.complete(transactionId)).rejects.toThrow(/closed/i);
  });
});
