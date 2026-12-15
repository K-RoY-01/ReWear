import { beforeEach, describe, expect, it, vi } from 'vitest';

// Demo mode: the delivery flow is exercised against the in-browser database, no server needed.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});

import { readDb, writeDb } from '@/services/demo/db';
import { currentUserId, writeSession } from '@/services/session';
import { deliveryService } from '@/services/delivery.service';
import { transactionService } from '@/services/transaction.service';
import type { DeliveryAddress, MarketplaceListing } from '@/types';

/**
 * Buy now → cash on delivery, in the order it can go wrong:
 *
 *  1. an incomplete address is refused before anything is written — no listing left reserved;
 *  2. a completed order carries the address, the amount to collect and a `Due` state;
 *  3. an order cannot be marked delivered until a delivery exists;
 *  4. delivering marks the cash collected and completes the sale;
 *  5. cancelling cancels the delivery and puts the listing back on the market;
 *  6. duplicate and self-purchases are refused.
 *
 * The API path enforces the same rules in `backend/src/services/delivery.service.ts`; demo mode is
 * used here because it needs no database.
 */
const ADDRESS: DeliveryAddress = {
  recipientName: 'Kanta Roy',
  phone: '01712345678',
  addressLine1: 'Flat 5B, House 27, Road 11, Banani',
  addressLine2: 'Block D',
  city: 'Dhaka',
  postcode: '1213',
  landmark: 'Opposite Kemal Ataturk Avenue',
  instructions: 'Call before arriving.',
};

function saleListing(id: string, sellerId: string, price = 500): MarketplaceListing {
  return {
    id,
    title: 'White shirt',
    description: 'Received in an exchange with Rahim Chowdhury.',
    category: 'Shirts',
    condition: 'Good',
    listingType: 'Sale',
    size: 'L',
    images: ['/uploads/shirt.jpg'],
    price,
    currency: 'BDT',
    location: 'Dhaka, Bangladesh',
    sellerId,
    sellerName: 'Seller',
    status: 'Active',
    createdAt: new Date().toISOString(),
    views: 0,
  } as unknown as MarketplaceListing;
}

/** The seller sends it, then the buyer confirms — a sale takes both sides to close. */
async function dispatchThenConfirm(transactionId: string, buyerId: string, sellerId: string) {
  writeSession({ userId: sellerId, mode: 'demo', startedAt: new Date().toISOString() });
  await transactionService.dispatch(transactionId);
  writeSession({ userId: buyerId, mode: 'demo', startedAt: new Date().toISOString() });
  return transactionService.complete(transactionId);
}

describe('cash on delivery', () => {
  let me = '';
  let sellerId = '';
  let listing: MarketplaceListing;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    me = readDb((db) => db.users[0].id);
    sellerId = readDb((db) => db.users[1].id);
    writeSession({ userId: me, mode: 'demo', startedAt: new Date().toISOString() });

    listing = saleListing('listing-cod-1', sellerId);
    writeDb((db) => {
      db.listings.unshift(listing);
      db.deliveries.length = 0;
      db.transactions.length = 0;
    });
  });

  it('records the exact address and the amount to collect', async () => {
    const { delivery, transactionId } = await deliveryService.buy(listing, ADDRESS);

    expect(delivery.status).toBe('Due');
    expect(delivery.amount).toBe(500);
    expect(delivery.currency).toBe('BDT');
    expect(delivery.recipientName).toBe('Kanta Roy');
    expect(delivery.phone).toBe('01712345678');
    expect(delivery.addressLine1).toContain('House 27');
    expect(delivery.city).toBe('Dhaka');
    expect(delivery.landmark).toContain('Kemal Ataturk');

    const after = readDb((db) => ({
      listing: db.listings.find((entry) => entry.id === listing.id),
      transaction: db.transactions.find((entry) => entry.id === transactionId),
    }));
    // Reserved, but not sold: the cash is collected when it arrives.
    expect(after.listing?.status).toBe('Pending');
    expect(after.transaction?.status).toBe('Active');
  });

  it('refuses an incomplete address before reserving anything', async () => {
    await expect(
      deliveryService.buy(listing, { ...ADDRESS, addressLine1: 'Flat 5B' }),
    ).rejects.toThrow(/full address/i);
    await expect(deliveryService.buy(listing, { ...ADDRESS, phone: '12' })).rejects.toThrow(
      /phone number/i,
    );

    expect(readDb((db) => db.listings.find((entry) => entry.id === listing.id)?.status)).toBe(
      'Active',
    );
    expect(readDb((db) => db.deliveries.length)).toBe(0);
  });

  it('will not sell a reserved listing twice, or to its own seller', async () => {
    await deliveryService.buy(listing, ADDRESS);
    await expect(deliveryService.buy(listing, ADDRESS)).rejects.toThrow(/no longer available/i);

    const own = saleListing('listing-cod-own', currentUserId());
    writeDb((db) => db.listings.unshift(own));
    await expect(deliveryService.buy(own, ADDRESS)).rejects.toThrow(/your own listing/i);
  });

  it('will not close a sale that has no delivery booked', async () => {
    const transactionId = writeDb((db) => {
      const created = {
        id: 'txn-no-address',
        requestId: null,
        listingId: listing.id,
        listingTitle: listing.title,
        listingImage: '',
        type: 'Resale Interest' as const,
        participantIds: [sellerId, currentUserId()],
        participantNames: ['Seller', 'Buyer'],
        ownerId: sellerId,
        requesterId: currentUserId(),
        status: 'Active' as const,
        startedAt: new Date().toISOString(),
      };
      db.transactions.unshift(created);
      return created.id;
    });

    await expect(transactionService.complete(transactionId)).rejects.toThrow(/no delivery booked/i);
  });

  it('marks the cash collected when the buyer confirms the order arrived', async () => {
    const { delivery, transactionId } = await deliveryService.buy(listing, ADDRESS);

    const buyerId = currentUserId();
    const completed = await dispatchThenConfirm(transactionId, buyerId, sellerId);
    expect(completed.status).toBe('Completed');

    const after = readDb((db) => db.deliveries.find((entry) => entry.id === delivery.id));
    expect(after?.status).toBe('Delivered');
    expect(after?.deliveredAt).toBeTruthy();
    expect(readDb((db) => db.listings.find((entry) => entry.id === listing.id)?.status)).toBe(
      'Completed',
    );
  });

  it('cancels the delivery and re-lists the item when the order is called off', async () => {
    const { delivery, transactionId } = await deliveryService.buy(listing, ADDRESS);

    await transactionService.cancel(transactionId);

    const after = readDb((db) => ({
      delivery: db.deliveries.find((entry) => entry.id === delivery.id),
      listing: db.listings.find((entry) => entry.id === listing.id),
    }));
    expect(after.delivery?.status).toBe('Cancelled');
    expect(after.listing?.status).toBe('Active');
  });

  it('books a delivery for a sale the buyer was already accepted on', async () => {
    // Request → accept → the buyer still has to say where it goes.
    const transactionId = writeDb((db) => {
      const created = {
        id: 'txn-accepted',
        requestId: null,
        listingId: listing.id,
        listingTitle: listing.title,
        listingImage: '',
        type: 'Resale Interest' as const,
        participantIds: [sellerId, currentUserId()],
        participantNames: ['Seller', 'Buyer'],
        ownerId: sellerId,
        requesterId: currentUserId(),
        status: 'Active' as const,
        startedAt: new Date().toISOString(),
      };
      db.transactions.unshift(created);
      return created.id;
    });

    const transaction = readDb((db) => db.transactions.find((entry) => entry.id === transactionId))!;
    const delivery = await deliveryService.bookForTransaction(transaction, ADDRESS);
    expect(delivery.status).toBe('Due');

    const buyerId = currentUserId();
    const completed = await dispatchThenConfirm(transactionId, buyerId, sellerId);
    expect(completed.status).toBe('Completed');
  });

  it('reports what is collected and what is still due for the seller', async () => {
    const first = await deliveryService.buy(listing, ADDRESS);
    const second = saleListing('listing-cod-2', sellerId, 300);
    writeDb((db) => db.listings.unshift(second));
    await deliveryService.buy(second, ADDRESS);

    const buyerId = currentUserId();
    await dispatchThenConfirm(first.transactionId, buyerId, sellerId);

    writeSession({ userId: sellerId, mode: 'demo', startedAt: new Date().toISOString() });

    const summary = await deliveryService.summary();
    expect(summary.collected).toBe(500);
    expect(summary.collectedCount).toBe(1);
    expect(summary.due).toBe(300);
    expect(summary.dueCount).toBe(1);
  });
});
