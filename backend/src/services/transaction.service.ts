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
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors';
import { activityTypeForRequest } from '../utils/enums';
import { serializeTransaction } from '../utils/serializers';
import * as notificationService from './notification.service';
import * as deliveryService from './delivery.service';
import type { CircularTransaction } from '../types/api';

const include = {
  listing: { select: { title: true, imageUrls: true, clothingItemId: true, id: true } },
  delivery: {
    select: {
      id: true,
      transactionId: true,
      listingId: true,
      buyerId: true,
      sellerId: true,
      amount: true,
      currency: true,
      status: true,
      recipientName: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      postcode: true,
      landmark: true,
      instructions: true,
      createdAt: true,
      deliveredAt: true,
      cancelledAt: true,
    },
  },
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
    include: {
      listing: { select: { title: true, clothingItemId: true, id: true } },
      request: { select: { offeredItemId: true } },
      delivery: { select: { status: true } },
      owner: { select: { name: true } },
      participant: { select: { name: true } },
    },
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
  /*
   * A sale closes in two steps: the seller hands the garment to the courier, then the buyer confirms
   * it arrived. Before this, either side could mark an order delivered on the other's behalf and the
   * sale completed with nobody having received anything.
   */
  if (transaction.transactionType === 'RESALE_INTEREST') {
    const deliveryStatus = transaction.delivery?.status;
    if (!deliveryStatus) {
      throw conflict('This order has no delivery booked yet. Ask the buyer for their address first.');
    }
    if (deliveryStatus === 'DUE') {
      throw conflict('The seller has not dispatched this order yet.');
    }
    if (deliveryStatus !== 'DISPATCHED') {
      throw conflict('This order can no longer be completed.');
    }
    if (transaction.participantId !== userId) {
      throw forbidden('Only the buyer can confirm that the order arrived.');
    }
  }

  /*
   * A swap needs two garments. Completing an exchange where one side has nothing to give handed the
   * owner's item to the other person and left the owner with nothing — an exchange that emptied one
   * wardrobe. It is caught here, at the point where the garments actually move.
   */
  if (transaction.transactionType === 'EXCHANGE') {
    const missing =
      !transaction.listing.clothingItemId
        ? 'the listing is not linked to a wardrobe item'
        : !transaction.request?.offeredItemId
          ? 'the requester did not offer a garment in return'
          : null;
    if (missing) {
      throw conflict(
        `This exchange cannot be completed: ${missing}. A swap needs a garment from each side.`,
      );
    }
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

    // The cash is collected when the garment arrives, so the order closes with the transaction.
    await deliveryService.markDeliveredInTx(tx, transaction.id);

    /*
     * A sale and a donation are handovers too, and only the exchange branch used to move the
     * garment. The giver's row was relabelled and the receiver's wardrobe stayed empty, so the
     * transaction recorded an outcome that never reached the person it was for.
     *
     * This runs before the lifecycle block below so the source is still in the giver's wardrobe
     * when the copy is made; both write the same retiring status, so the order is harmless.
     */
    if (
      transaction.transactionType === 'RESALE_INTEREST' ||
      transaction.transactionType === 'DONATION'
    ) {
      const ownerItemId = transaction.listing.clothingItemId;
      if (ownerItemId) {
        const isSale = transaction.transactionType === 'RESALE_INTEREST';
        await transferGarment(tx, {
          fromItemId: ownerItemId,
          toUserId: transaction.participantId,
          note: isSale
            ? `Purchased from ${transaction.owner.name}.`
            : `Received as a donation from ${transaction.owner.name}.`,
          retireAs: isSale ? 'RESOLD' : 'DONATED',
        });
      }
    }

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

    /*
     * An exchange is a swap, not a disappearance. Marking the owner's item EXCHANGED alone left the
     * garment in their wardrobe and gave the other person nothing — so both participants now receive
     * the other's item as a new wardrobe entry, and both originals are marked as having left.
     *
     * The record is copied rather than re-owned: analyses, wear history and outfits all point at the
     * original row, and moving that row would silently rewrite someone else's history.
     */
    if (transaction.transactionType === 'EXCHANGE') {
      const ownerItemId = transaction.listing.clothingItemId;
      const participantItemId = transaction.request?.offeredItemId ?? null;

      if (ownerItemId) {
        await transferGarment(tx, {
          fromItemId: ownerItemId,
          toUserId: transaction.participantId,
          note: `Received in an exchange with ${transaction.owner.name}.`,
        });
      }
      if (participantItemId) {
        await transferGarment(tx, {
          fromItemId: participantItemId,
          toUserId: transaction.ownerId,
          note: `Received in an exchange with ${transaction.participant.name}.`,
        });
      }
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

    /*
     * Re-read rather than returning the row from the update above: the delivery status changed
     * inside this transaction, and a stale copy would tell the client the order never went out.
     */
    void updated;
    return tx.circularTransaction.findUniqueOrThrow({ where: { id }, include });
  });

  return serializeTransaction(row);
}

/**
 * The seller saying the garment has gone out — the first half of a two-party handover.
 *
 * Nothing is collected and no activity is logged here: the buyer confirming receipt is what closes
 * the sale. Splitting the two is what stops one participant closing a handover for the other.
 */
export async function dispatch(userId: string, id: string): Promise<CircularTransaction> {
  const transaction = await prisma.circularTransaction.findUnique({
    where: { id },
    include: {
      listing: { select: { title: true } },
      delivery: { select: { status: true } },
    },
  });
  if (!transaction) throw notFound('That transaction no longer exists.');
  if (transaction.ownerId !== userId && transaction.participantId !== userId) {
    throw forbidden('You are not part of this transaction.');
  }
  if (transaction.transactionType !== 'RESALE_INTEREST') {
    throw badRequest('Only a sale is dispatched. Other handovers are arranged between members.');
  }
  if (transaction.ownerId !== userId) {
    throw forbidden('Only the seller can mark an order dispatched.');
  }
  if (transaction.status !== 'ACTIVE') {
    throw conflict('This transaction is already closed.');
  }
  if (!transaction.delivery) {
    throw conflict('This order has no delivery booked yet. Ask the buyer for their address first.');
  }
  if (transaction.delivery.status !== 'DUE') {
    throw conflict('This order has already gone out.');
  }

  const row = await prisma.$transaction(async (tx) => {
    await deliveryService.markDispatchedInTx(tx, transaction.id);
    return tx.circularTransaction.findUniqueOrThrow({ where: { id }, include });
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

    // Nothing will be delivered, and no cash is due.
    await deliveryService.cancelInTx(tx, transaction.id);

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

    /*
     * Re-read rather than returning the row from the update above: the delivery status changed
     * inside this transaction, and a stale copy would tell the client the order never went out.
     */
    void updated;
    return tx.circularTransaction.findUniqueOrThrow({ where: { id }, include });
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

/**
 * Gives one participant's garment to the other participant.
 *
 * The original row is marked EXCHANGED (kept for history), and a copy becomes part of the recipient's
 * wearable wardrobe. Ownership of the original is never reassigned: its analyses and wear events
 * belong to the person who recorded them.
 */
async function transferGarment(
  tx: Prisma.TransactionClient,
  input: {
    fromItemId: string;
    toUserId: string;
    note: string;
    /** How the original leaves the giver's wardrobe: an exchange, a sale or a donation. */
    retireAs?: 'EXCHANGED' | 'RESOLD' | 'DONATED';
  },
) {
  const source = await tx.clothingItem.findUnique({
    where: { id: input.fromItemId },
  });
  if (!source) return;

  // Already left this wardrobe in an earlier completion — do not hand over a second copy.
  if (['EXCHANGED', 'RESOLD', 'DONATED'].includes(source.lifecycleStatus)) return;

  await tx.clothingItem.create({
    data: {
      userId: input.toUserId,
      name: source.name,
      category: source.category,
      color: source.color,
      colorFamily: source.colorFamily,
      pattern: source.pattern,
      style: source.style,
      material: source.material,
      condition: source.condition,
      brand: source.brand,
      size: source.size,
      imageUrl: source.imageUrl,
      imagePublicId: source.imagePublicId,
      notes: input.note,
      lifecycleStatus: 'IN_WARDROBE',
    },
  });

  await tx.clothingItem.update({
    where: { id: source.id },
    data: { lifecycleStatus: input.retireAs ?? 'EXCHANGED' },
  });
}
