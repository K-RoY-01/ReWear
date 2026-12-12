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
import type { ActivityType, CircularTransaction, MarketplaceRequest } from '@/types';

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

  async complete(id: string): Promise<CircularTransaction> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<CircularTransaction>(endpoints.transactions.status(id), {
          status: 'Completed',
        }),
      );
    }
    await latency();
    const txn = writeDb((db) => {
      const record = db.transactions.find((entry) => entry.id === id);
      if (!record) throw new Error('That transaction no longer exists.');
      if (!record.participantIds.includes(currentUserId())) {
        throw new Error('Only participants can update this transaction.');
      }
      if (record.status !== 'Active') throw new Error('This transaction is already closed.');
      record.status = 'Completed';
      record.completedAt = nowIso();

      if (record.requestId) {
        const request = db.requests.find((entry) => entry.id === record.requestId);
        if (request) request.status = 'Completed';
      }
      const listing = db.listings.find((entry) => entry.id === record.listingId);
      if (listing) listing.status = 'Completed';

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
      return { ...record };
    });
  },
};
