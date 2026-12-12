/**
 * Circular transactions.
 *
 * A transaction is created when a request is ACCEPTED. It is only marked
 * COMPLETED when a participant explicitly confirms the handover — the system
 * never assumes that an accepted request means anything changed hands.
 *
 * Completion is the single place where a circular activity is written, and the
 * activity carries a `dedupeKey` built from the transaction id so repeated
 * completion attempts cannot inflate the sustainability dashboard.
 */
import { prisma } from '../config/prisma';
import { conflict, forbidden, notFound } from '../utils/errors';
import { activityTypeForRequest } from '../utils/enums';
import { serializeTransaction } from '../utils/serializers';
import * as notificationService from './notification.service';
import type { CircularTransaction } from '../types/api';

const include = {
  listing: { select: { title: true, imageUrls: true, clothingItemId: true, id: true } },
  owner: { select: { name: true } },
  participant: { select: { name: true } },
} as const;

export async function list(userId: string): Promise<CircularTransaction[]> {
  const rows = await prisma.circularTransaction.findMany({
    where: { OR: [{ ownerId: userId }, { participantId: userId }] },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    include,
  });
  return rows.map((row) => serializeTransaction(row));
}

export async function getById(userId: string, id: string): Promise<CircularTransaction> {
  const row = await prisma.circularTransaction.findUnique({ where: { id }, include });
  if (!row) throw notFound('That transaction no longer exists.');
  if (row.ownerId !== userId && row.participantId !== userId) {
    throw forbidden('You are not part of this transaction.');
  }
  return serializeTransaction(row);
}

export async function complete(userId: string, id: string): Promise<CircularTransaction> {
  const transaction = await prisma.circularTransaction.findUnique({
    where: { id },
    include: { listing: { select: { title: true, clothingItemId: true, id: true } } },
  });
  if (!transaction) throw notFound('That transaction no longer exists.');
  if (transaction.ownerId !== userId && transaction.participantId !== userId) {
    throw forbidden('You are not part of this transaction.');
  }
  if (transaction.status === 'COMPLETED') {
    throw conflict('This transaction is already completed.');
  }
  if (transaction.status === 'CANCELLED') {
    throw conflict('A cancelled transaction cannot be completed.');
  }

  const completedAt = new Date();

  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.circularTransaction.update({
      where: { id },
      data: { status: 'COMPLETED', completedAt },
      include,
    });

    await tx.marketplaceRequest.update({
      where: { id: transaction.requestId ?? '' },
      data: { status: 'COMPLETED', respondedAt: completedAt },
    }).catch(() => undefined);

    await tx.marketplaceListing.update({
      where: { id: transaction.listingId },
      data: { status: 'COMPLETED' },
    });

    // Reflect the outcome on the linked wardrobe item where there is one.
    if (transaction.listing.clothingItemId) {
      const nextStatus =
        transaction.transactionType === 'DONATION'
          ? 'DONATED'
          : transaction.transactionType === 'EXCHANGE'
            ? 'EXCHANGED'
            : transaction.transactionType === 'RESALE_INTEREST'
              ? 'RESOLD'
              : 'IN_WARDROBE';
      await tx.clothingItem.update({
        where: { id: transaction.listing.clothingItemId },
        data: { lifecycleStatus: nextStatus },
      });
    }

    const activityType = activityTypeForRequest(transaction.transactionType);
    const description = describeActivity(activityType, transaction.listing.title);

    // `dedupeKey` makes double completion a no-op for the ledger.
    await notificationService.logActivity(tx, {
      userId,
      activityType,
      description,
      transactionId: transaction.id,
      clothingItemId: transaction.listing.clothingItemId,
      activityDate: completedAt,
      dedupeKey: `transaction:${transaction.id}:completed`,
      metadata: {
        transactionId: transaction.id,
        listingId: transaction.listingId,
        listingTitle: transaction.listing.title,
      },
    });

    const counterpartId =
      transaction.ownerId === userId ? transaction.participantId : transaction.ownerId;

    await notificationService.notify(tx, {
      userId: counterpartId,
      type: 'SUSTAINABILITY',
      title: 'Circular transaction completed',
      message: `“${transaction.listing.title}” was marked complete. The activity now appears on both dashboards.`,
      href: '/app/transactions',
      relatedEntityId: transaction.id,
      relatedEntityType: 'circular-transaction',
    });

    if (transaction.requestId) {
      await tx.donationRecord.upsert({
        where: { transactionId: transaction.id },
        create: {
          userId: transaction.ownerId,
          clothingItemId: transaction.listing.clothingItemId,
          listingId: transaction.listingId,
          transactionId: transaction.id,
          status: transaction.transactionType === 'DONATION' ? 'COMPLETED' : 'PENDING',
          completedAt: transaction.transactionType === 'DONATION' ? completedAt : null,
          notes: null,
        },
        update: {
          status: transaction.transactionType === 'DONATION' ? 'COMPLETED' : 'PENDING',
          completedAt: transaction.transactionType === 'DONATION' ? completedAt : null,
        },
      });
    }

    return updated;
  });

  return serializeTransaction(row);
}

export async function cancel(userId: string, id: string): Promise<CircularTransaction> {
  const transaction = await prisma.circularTransaction.findUnique({
    where: { id },
    include: { listing: { select: { title: true, id: true } } },
  });
  if (!transaction) throw notFound('That transaction no longer exists.');
  if (transaction.ownerId !== userId && transaction.participantId !== userId) {
    throw forbidden('You are not part of this transaction.');
  }
  if (transaction.status !== 'ACTIVE') {
    throw conflict('Only an active transaction can be cancelled.');
  }

  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.circularTransaction.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include,
    });

    if (transaction.requestId) {
      await tx.marketplaceRequest.update({
        where: { id: transaction.requestId },
        data: { status: 'CANCELLED' },
      });
    }
    // The listing returns to the marketplace rather than staying in escrow.
    await tx.marketplaceListing.update({
      where: { id: transaction.listingId },
      data: { status: 'ACTIVE' },
    });

    const counterpartId =
      transaction.ownerId === userId ? transaction.participantId : transaction.ownerId;

    await notificationService.notify(tx, {
      userId: counterpartId,
      type: 'REQUEST_STATUS',
      title: 'Transaction cancelled',
      message: `The transaction for “${transaction.listing.title}” was cancelled.`,
      href: '/app/transactions',
      relatedEntityId: transaction.id,
      relatedEntityType: 'circular-transaction',
    });

    return updated;
  });

  return serializeTransaction(row);
}

function describeActivity(
  type: ReturnType<typeof activityTypeForRequest>,
  listingTitle: string,
): string {
  switch (type) {
    case 'EXCHANGE_COMPLETED':
      return `Completed an exchange for “${listingTitle}”.`;
    case 'CLOTHING_DONATED':
      return `Donated “${listingTitle}” to another member.`;
    case 'RESALE_COMPLETED':
      return `Passed on “${listingTitle}” through the marketplace.`;
    case 'CLOTHING_REPAIRED':
      return `Completed a repair service for “${listingTitle}”.`;
    default:
      return `Completed a circular action for “${listingTitle}”.`;
  }
}
