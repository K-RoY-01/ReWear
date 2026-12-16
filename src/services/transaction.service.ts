/**
 * Circular transactions.
 *
 * A transaction is created only when an owner accepts a request — it starts as
 * `Active` and is never shown as completed until a participant explicitly marks
 * it completed. Completing one records the matching sustainability activity.
 */
import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type { ActivityType, CircularTransaction, ClothingItem, MarketplaceRequest } from '@/types';

const ACTIVITY_FOR_TYPE: Record<CircularTransaction['type'], ActivityType> = {
  Exchange: 'Exchange completed',
  Donation: 'Clothing donated',
  'Resale Interest': 'Resale completed',
  'Repair Service': 'Clothing repaired',
};

function transactionForRequest(request: MarketplaceRequest): CircularTransaction | null {
  return writeDb((db) => {
    const existing = db.transactions.find((txn) => txn.requestId === request.id);
    if (existing) return null;
    const names = [request.ownerName, request.requesterName];
    const txn: CircularTransaction = {
      id: uid('txn'),
      requestId: request.id,
      listingId: request.listingId,
      listingTitle: request.listingTitle,
      listingImage: request.listingImage,
      type: request.type,
      participantIds: [request.ownerId, request.requesterId],
      participantNames: names,
      ownerId: request.ownerId,
      requesterId: request.requesterId,
      status: 'Active',
      startedAt: nowIso(),
      handoverMethod: 'To be arranged',
    };
    db.transactions.unshift(txn);
    return txn;
  });
}

/**
 * What a completed transaction means for the garment itself.
 *
 * A repair returns the item to the wardrobe; everything else means it has left. The item is kept
 * rather than deleted so the history stays intact, but its status must change — otherwise the
 * wardrobe still offers a garment the user has given away.
 */
export function lifeCycleStatusForTransaction(
  type: CircularTransaction['type'],
): ClothingItem['lifeCycleStatus'] {
  switch (type) {
    case 'Donation':
      return 'Donated';
    case 'Exchange':
      return 'Exchanged';
    case 'Resale Interest':
      return 'Resold';
    default:
      return 'In wardrobe';
  }
}

export const transactionService = {
  async list(): Promise<CircularTransaction[]> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.get<CircularTransaction[]>(endpoints.transactions.list),
      );
    }
    await latency();
    return writeDb((db) => {
      const me = currentUserId();
      return db.transactions
        .filter((txn) => txn.participantIds.includes(me))
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    });
  },

  /** Called when an owner accepts a request — opens the transaction record. */
  async openFromRequest(request: MarketplaceRequest): Promise<CircularTransaction | null> {
    if (!config.isDemo) return null;
    return transactionForRequest(request);
  },

  /**
   * The seller saying the garment is on its way — the first half of a two-party handover.
   *
   * Nothing is collected and no activity is logged yet: the buyer confirming receipt is what closes
   * the sale. Splitting the two is what stops one participant closing a handover for the other.
   */
  async dispatch(id: string): Promise<CircularTransaction> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<CircularTransaction>(endpoints.transactions.status(id), {
          status: 'Dispatched',
        }),
      );
    }
    await latency();
    const me = currentUserId();
    return writeDb((db) => {
      const record = db.transactions.find((entry) => entry.id === id);
      if (!record) throw new Error('That transaction no longer exists.');
      if (record.type !== 'Resale Interest') {
        throw new Error('Only a sale is dispatched. Other handovers are arranged between members.');
      }
      if (record.ownerId !== me) throw new Error('Only the seller can mark an order dispatched.');
      if (record.status !== 'Active') throw new Error('This transaction is already closed.');

      const delivery = db.deliveries.find((entry) => entry.transactionId === record.id);
      if (!delivery) {
        throw new Error('This order has no delivery booked yet. Ask the buyer for their address first.');
      }
      if (delivery.status !== 'Due') throw new Error('This order has already gone out.');

      delivery.status = 'Dispatched';
      delivery.dispatchedAt = nowIso();
      record.delivery = { ...delivery };

      db.notifications.unshift({
        id: uid('notif'),
        ownerId: delivery.buyerId,
        type: 'sustainability',
        title: 'On its way',
        message: `Your order is on its way. Confirm when it arrives and ${delivery.currency} ${delivery.amount} is collected on delivery.`,
        createdAt: nowIso(),
        read: false,
        href: '/app/transactions',
      });

      return { ...record };
    });
  },

  async complete(id: string): Promise<CircularTransaction> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<CircularTransaction>(endpoints.transactions.status(id), {
          status: 'Completed',
        }),
      );
    }
    await latency();
    const me = currentUserId();
    const txn = writeDb((db) => {
      const record = db.transactions.find((entry) => entry.id === id);
      if (!record) throw new Error('That transaction no longer exists.');
      if (!record.participantIds.includes(me)) {
        throw new Error('Only participants can update this transaction.');
      }
      if (record.status !== 'Active') throw new Error('This transaction is already closed.');

      /*
       * A sale closes in two steps: the seller hands the garment to the courier, then the buyer
       * confirms it arrived. Before this, either side could mark an order delivered on the other's
       * behalf, so a sale completed with nobody having received anything.
       */
      const delivery = db.deliveries.find((entry) => entry.transactionId === record.id);
      if (record.type === 'Resale Interest') {
        if (!delivery) {
          throw new Error(
            'This order has no delivery booked yet. Ask the buyer for their address first.',
          );
        }
        if (delivery.status === 'Due') throw new Error('The seller has not dispatched this order yet.');
        if (delivery.status !== 'Dispatched') throw new Error('This order can no longer be completed.');
        if (record.requesterId !== me) {
          throw new Error('Only the buyer can confirm that the order arrived.');
        }
      }

      /*
       * A swap needs two garments. Completing an exchange where one side has nothing to give handed
       * the owner's item to the other person and left the owner with nothing — an exchange that
       * emptied one wardrobe.
       */
      if (record.type === 'Exchange') {
        const request = record.requestId
          ? db.requests.find((entry) => entry.id === record.requestId)
          : undefined;
        const listed = db.listings.find((entry) => entry.id === record.listingId);
        const missing = !listed?.wardrobeItemId
          ? 'the listing is not linked to a wardrobe item'
          : !request?.offeredItemId
            ? 'the requester did not offer a garment in return'
            : null;
        if (missing) {
          throw new Error(
            `This exchange cannot be completed: ${missing}. A swap needs a garment from each side.`,
          );
        }
      }

      record.status = 'Completed';
      record.completedAt = nowIso();

      if (record.requestId) {
        const request = db.requests.find((entry) => entry.id === record.requestId);
        if (request) request.status = 'Completed';
      }
      const listing = db.listings.find((entry) => entry.id === record.listingId);
      if (listing) listing.status = 'Completed';

      // The courier handed it over and the cash was collected.
      if (delivery && (delivery.status === 'Due' || delivery.status === 'Dispatched')) {
        delivery.status = 'Delivered';
        delivery.deliveredAt = nowIso();
        db.notifications.unshift({
          id: uid('notif'),
          ownerId: delivery.buyerId,
          type: 'sustainability',
          title: 'Delivered',
          message: `Your order arrived and ${delivery.currency} ${delivery.amount} was collected on delivery.`,
          createdAt: nowIso(),
          read: false,
          href: '/app/transactions',
        });
        record.delivery = { ...delivery };
      }

      /*
       * Mirror the outcome onto the linked wardrobe item, the way the server does. Demo mode skipped
       * this entirely, so a completed exchange left the garment looking available in the wardrobe.
       */
      if (listing?.wardrobeItemId) {
        const linked = db.wardrobe.find((item) => item.id === listing.wardrobeItemId);
        if (linked) linked.lifeCycleStatus = lifeCycleStatusForTransaction(record.type);
      }

      /*
       * An exchange swaps garments: each side receives the other's item as a new wardrobe entry and
       * their own leaves. Without this the item was merely relabelled and nobody gained anything.
       */
      if (record.type === 'Exchange') {
        const request = record.requestId
          ? db.requests.find((entry) => entry.id === record.requestId)
          : undefined;

        const give = (itemId: string | null | undefined, toUserId: string, fromName: string) => {
          const source = itemId ? db.wardrobe.find((item) => item.id === itemId) : undefined;
          if (!source || source.lifeCycleStatus === 'Exchanged') return;
          db.wardrobe.push({
            ...source,
            id: uid('item'),
            ownerId: toUserId,
            lifeCycleStatus: 'In wardrobe',
            wearCount: 0,
            addedAt: nowIso(),
            notes: `Received in an exchange with ${fromName}.`,
          });
          source.lifeCycleStatus = 'Exchanged';
        };

        give(
          listing?.wardrobeItemId,
          request?.requesterId ?? record.participantIds[1] ?? currentUserId(),
          record.participantNames[1] ?? 'another member',
        );
        give(request?.offeredItemId, listing?.sellerId ?? '', record.participantNames[0] ?? 'another member');
      }

      /*
       * A sale and a donation are handovers too. Only the exchange branch above moved the garment,
       * so a buyer or a recipient ended up with nothing in their wardrobe while the seller's row was
       * relabelled — the transaction claimed an outcome the receiver never got.
       */
      if (record.type === 'Resale Interest' || record.type === 'Donation') {
        const source = listing?.wardrobeItemId
          ? db.wardrobe.find((item) => item.id === listing.wardrobeItemId)
          : undefined;
        const receiverId =
          record.requesterId ??
          record.participantIds.find((id) => id !== record.ownerId) ??
          null;
        const fromName = record.participantNames[0] ?? 'another member';

        if (source && receiverId && receiverId !== source.ownerId) {
          db.wardrobe.push({
            ...source,
            id: uid('item'),
            ownerId: receiverId,
            lifeCycleStatus: 'In wardrobe',
            wearCount: 0,
            addedAt: nowIso(),
            notes:
              record.type === 'Donation'
                ? `Received as a donation from ${fromName}.`
                : `Purchased from ${fromName}.`,
          });
          source.lifeCycleStatus = record.type === 'Donation' ? 'Donated' : 'Resold';
        }
      }

      // The circular outcome is only recorded once it has actually happened.
      db.activities.unshift({
        id: uid('act'),
        ownerId: currentUserId(),
        type: ACTIVITY_FOR_TYPE[record.type],
        itemId: null,
        itemName: record.listingTitle,
        date: nowIso(),
        status: 'Completed',
        details:
          record.type === 'Repair Service'
            ? `Repair completed with ${record.participantNames.find((name) => name !== record.participantNames[0]) ?? 'the service provider'}.`
            : `${record.type} completed with ${record.participantNames.filter(Boolean).join(' & ')}.`,
        origin: 'user activity',
      });
      db.notifications.unshift({
        id: uid('notif'),
        ownerId: currentUserId(),
        type: 'sustainability',
        title: 'Transaction completed',
        message: `“${record.listingTitle}” is marked complete and has been added to your sustainability log.`,
        createdAt: nowIso(),
        read: false,
        href: '/app/sustainability',
      });
      return { ...record };
    });
    return txn;
  },

  async cancel(id: string): Promise<CircularTransaction> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<CircularTransaction>(endpoints.transactions.status(id), {
          status: 'Cancelled',
        }),
      );
    }
    await latency();
    return writeDb((db) => {
      const record = db.transactions.find((entry) => entry.id === id);
      if (!record) throw new Error('That transaction no longer exists.');
      if (!record.participantIds.includes(currentUserId())) {
        throw new Error('Only participants can update this transaction.');
      }
      if (record.status !== 'Active') throw new Error('This transaction is already closed.');
      record.status = 'Cancelled';

      /*
       * An order the courier already left with is returned, not cancelled: the garment never reached
       * the buyer, so the seller keeps it and the listing goes back up.
       */
      const delivery = db.deliveries.find((entry) => entry.transactionId === record.id);
      if (delivery && (delivery.status === 'Due' || delivery.status === 'Dispatched')) {
        const returned = delivery.status === 'Dispatched';
        delivery.status = returned ? 'Returned' : 'Cancelled';
        delivery.cancelledAt = nowIso();
        db.notifications.unshift({
          id: uid('notif'),
          ownerId: delivery.buyerId,
          type: 'request-status',
          title: returned ? 'Delivery returned' : 'Delivery cancelled',
          message: returned
            ? 'You declined the delivery, so the garment goes back to the seller and no cash is due.'
            : 'The sale was cancelled, so nothing will be delivered and no cash is due.',
          createdAt: nowIso(),
          read: false,
          href: '/app/transactions',
        });
        record.delivery = { ...delivery };
      }

      // The listing goes back on the market so someone else can buy it.
      const listing = db.listings.find((entry) => entry.id === record.listingId);
      if (listing && listing.status === 'Pending') listing.status = 'Active';

      return { ...record };
    });
  },
};
