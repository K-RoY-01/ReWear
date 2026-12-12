/**
 * Cash-on-delivery orders.
 *
 * ReWear takes no payment and holds no money: the buyer pays the courier in cash when the garment
 * arrives. What the app has to do is capture a complete address and record whether the delivery
 * actually happened, because that is what closes the sale and logs the circular activity.
 *
 *   Due ──seller marks delivered──▶ Delivered   (cash collected, activity logged)
 *    └──either side cancels──▶ Cancelled        (listing returns to the marketplace)
 */
import { config } from '@/constants/config';
import { apiClient } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints } from '@/services/http/endpoints';
import { latency, readDb, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type {
  CircularTransaction,
  Delivery,
  DeliveryAddress,
  DeliverySummary,
  MarketplaceListing,
} from '@/types';

function notify(ownerId: string, title: string, message: string, href: string) {
  writeDb((db) => {
    db.notifications.unshift({
      id: uid('notif'),
      ownerId,
      type: 'request-status',
      title,
      message,
      createdAt: nowIso(),
      read: false,
      href,
    });
    return true;
  });
}

/** Mirrors the server rule so the form never submits something the API would reject. */
export function validateAddress(address: Partial<DeliveryAddress>): string | null {
  if ((address.recipientName ?? '').trim().length < 2) return 'Who should the courier ask for?';
  if (!/^[0-9+\-\s()]{6,20}$/.test((address.phone ?? '').trim())) {
    return 'Enter a phone number the courier can call on arrival.';
  }
  if ((address.addressLine1 ?? '').trim().length < 8) {
    return 'Enter the full address — house, road and area.';
  }
  if ((address.city ?? '').trim().length < 2) return 'Which city or town is this going to?';
  return null;
}

export const deliveryService = {
  async listMine(): Promise<Delivery[]> {
    if (!config.isDemo) return apiClient.get<Delivery[]>(endpoints.deliveries.list);
    await latency();
    const me = currentUserId();
    return readDb((db) =>
      db.deliveries.filter((delivery) => delivery.buyerId === me || delivery.sellerId === me),
    );
  },

  async summary(): Promise<DeliverySummary> {
    if (!config.isDemo) return apiClient.get<DeliverySummary>(endpoints.deliveries.summary);
    await latency();
    const me = currentUserId();
    const mine = readDb((db) => db.deliveries.filter((delivery) => delivery.sellerId === me));
    const total = (status: Delivery['status']) =>
      mine.filter((entry) => entry.status === status).reduce((sum, entry) => sum + entry.amount, 0);
    return {
      collected: total('Delivered'),
      collectedCount: mine.filter((entry) => entry.status === 'Delivered').length,
      due: total('Due'),
      dueCount: mine.filter((entry) => entry.status === 'Due').length,
      currency: mine[0]?.currency ?? 'BDT',
    };
  },

  /**
   * Buy now. The address is checked before anything is written, so an incomplete form can never
   * leave a listing reserved for an order that does not exist.
   */
  async buy(
    listing: MarketplaceListing,
    address: DeliveryAddress,
  ): Promise<{ transactionId: string; delivery: Delivery }> {
    const problem = validateAddress(address);
    if (problem) throw new Error(problem);

    if (!config.isDemo) {
      return apiClient.post<{ transactionId: string; delivery: Delivery }>(
        endpoints.marketplace.purchase(listing.id),
        address,
      );
    }

    await latency();
    const me = currentUserId();
    if (!me) throw new Error('Sign in to buy an item.');
    if (listing.sellerId === me) throw new Error('You cannot buy your own listing.');
    if (listing.listingType !== 'Sale') {
      throw new Error('Only sale listings can be bought directly — send a request instead.');
    }
    if (listing.status !== 'Active') throw new Error('This listing is no longer available.');

    const amount = Number(listing.price ?? 0);
    if (!(amount > 0)) throw new Error('This listing has no price to collect.');

    return writeDb((db) => {
      const live = db.listings.find((entry) => entry.id === listing.id);
      if (!live) throw new Error('That listing no longer exists.');
      if (live.status !== 'Active') throw new Error('This listing is no longer available.');

      const transaction: CircularTransaction = {
        id: uid('txn'),
        requestId: null,
        listingId: live.id,
        listingTitle: live.title,
        listingImage: live.images[0] ?? '',
        type: 'Resale Interest',
        participantIds: [live.sellerId, me],
        participantNames: [
          db.users.find((user) => user.id === live.sellerId)?.name ?? live.sellerName,
          db.users.find((user) => user.id === me)?.name ?? 'You',
        ],
        ownerId: live.sellerId,
        requesterId: me,
        status: 'Active',
        startedAt: nowIso(),
        handoverMethod: 'Courier delivery',
      };
      db.transactions.unshift(transaction);

      live.status = 'Pending';

      // Nobody else can be accepted for a reserved listing, so open requests are closed.
      for (const request of db.requests) {
        if (request.listingId === live.id && request.status === 'Pending') {
          request.status = 'Rejected';
          request.respondedAt = nowIso();
        }
      }

      const delivery: Delivery = {
        id: uid('del'),
        transactionId: transaction.id,
        listingId: live.id,
        buyerId: me,
        sellerId: live.sellerId,
        amount,
        currency: live.currency ?? 'BDT',
        status: 'Due',
        recipientName: address.recipientName.trim(),
        phone: address.phone.trim(),
        addressLine1: address.addressLine1.trim(),
        addressLine2: address.addressLine2?.trim() || undefined,
        city: address.city.trim(),
        postcode: address.postcode?.trim() || undefined,
        landmark: address.landmark?.trim() || undefined,
        instructions: address.instructions?.trim() || undefined,
        createdAt: nowIso(),
      };
      db.deliveries.unshift(delivery);
      transaction.delivery = delivery;

      db.notifications.unshift({
        id: uid('notif'),
        ownerId: live.sellerId,
        type: 'request-status',
        title: 'A buyer placed a delivery order',
        message: `${address.recipientName} bought “${live.title}” — cash on delivery of ${live.currency ?? 'BDT'} ${amount}. Deliver to ${address.addressLine1}, ${address.city}.`,
        createdAt: nowIso(),
        read: false,
        href: '/app/transactions',
      });

      return { transactionId: transaction.id, delivery };
    });
  },

  /** Books the delivery for a sale the buyer was already accepted on. */
  async bookForTransaction(
    transaction: CircularTransaction,
    address: DeliveryAddress,
  ): Promise<Delivery> {
    const problem = validateAddress(address);
    if (problem) throw new Error(problem);

    if (!config.isDemo) {
      return apiClient.post<Delivery>(endpoints.deliveries.list, {
        transactionId: transaction.id,
        ...address,
      });
    }

    await latency();
    const me = currentUserId();
    if (!me) throw new Error('Sign in to continue.');
    if (transaction.type !== 'Resale Interest') throw new Error('Only sales are delivered.');

    const listing = readDb((db) => db.listings.find((entry) => entry.id === transaction.listingId));
    const request = transaction.requestId
      ? readDb((db) => db.requests.find((entry) => entry.id === transaction.requestId))
      : undefined;
    const amount =
      request?.offerPrice && request.offerPrice > 0 ? request.offerPrice : Number(listing?.price ?? 0);
    if (!(amount > 0)) throw new Error('This listing has no price to collect.');

    const delivery = writeDb((db) => {
      const existing = db.deliveries.find((entry) => entry.transactionId === transaction.id);
      if (existing && existing.status !== 'Cancelled') {
        throw new Error('This order already has a delivery address.');
      }
      const created: Delivery = {
        id: uid('del'),
        transactionId: transaction.id,
        listingId: transaction.listingId,
        buyerId: me,
        sellerId: transaction.ownerId,
        amount,
        currency: listing?.currency ?? 'BDT',
        status: 'Due',
        recipientName: address.recipientName.trim(),
        phone: address.phone.trim(),
        addressLine1: address.addressLine1.trim(),
        addressLine2: address.addressLine2?.trim() || undefined,
        city: address.city.trim(),
        postcode: address.postcode?.trim() || undefined,
        landmark: address.landmark?.trim() || undefined,
        instructions: address.instructions?.trim() || undefined,
        createdAt: nowIso(),
      };
      db.deliveries.unshift(created);
      const record = db.transactions.find((entry) => entry.id === transaction.id);
      if (record) record.delivery = created;
      return created;
    });

    notify(
      transaction.ownerId,
      'A delivery was booked',
      `Deliver “${transaction.listingTitle}” to ${delivery.recipientName}, ${delivery.addressLine1}, ${delivery.city} — cash on delivery of ${delivery.currency} ${delivery.amount}.`,
      '/app/transactions',
    );

    return delivery;
  },
};
