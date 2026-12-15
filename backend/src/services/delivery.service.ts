/**
 * Cash-on-delivery orders.
 *
 * ReWear does not take payments, so there is no gateway, no wallet and no escrow here. What a sale
 * needs is a way to get the garment to the buyer and collect cash when it arrives — which means the
 * order has to carry the exact address, the amount to collect, and whether that collection happened.
 *
 * State machine:
 *
 *   DUE ──seller marks delivered──▶ DELIVERED   (cash collected, activity logged)
 *    └──either side cancels──▶ CANCELLED        (listing returns to the marketplace)
 *
 * The address is free text on purpose. "Exact address" in Dhaka is a landmark, a building name and a
 * flat number; a postcode lookup would reject perfectly deliverable addresses.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors';
import { deliveryStatusMap } from '../utils/enums';
import { serializeDelivery, type DeliveryWithRelations } from '../utils/serializers';
import * as notificationService from './notification.service';
import type { Delivery, DeliveryAddress } from '../types/api';

const include = {
  buyer: { select: { name: true } },
  seller: { select: { name: true } },
} as const;

/** Address rules, shared by both entry points so the two flows cannot drift. */
export function validateAddress(input: Partial<DeliveryAddress>): DeliveryAddress {
  const recipientName = input.recipientName?.trim() ?? '';
  const phone = input.phone?.trim() ?? '';
  const addressLine1 = input.addressLine1?.trim() ?? '';
  const city = input.city?.trim() ?? '';

  if (recipientName.length < 2) throw badRequest('Who should the courier ask for?');
  if (!/^[0-9+\-\s()]{6,20}$/.test(phone)) {
    throw badRequest('Enter a phone number the courier can call on arrival.');
  }
  if (addressLine1.length < 8) {
    throw badRequest('Enter the full address — house, road and area.');
  }
  if (city.length < 2) throw badRequest('Which city or town is this going to?');

  return {
    recipientName,
    phone,
    addressLine1,
    addressLine2: input.addressLine2?.trim() || undefined,
    city,
    postcode: input.postcode?.trim() || undefined,
    landmark: input.landmark?.trim() || undefined,
    instructions: input.instructions?.trim() || undefined,
  };
}

function addressData(address: DeliveryAddress) {
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? null,
    city: address.city,
    postcode: address.postcode ?? null,
    landmark: address.landmark ?? null,
    instructions: address.instructions ?? null,
  };
}

export async function create(
  userId: string,
  transactionId: string,
  address: DeliveryAddress,
): Promise<Delivery> {
  const transaction = await prisma.circularTransaction.findUnique({
    where: { id: transactionId },
    include: {
      listing: { select: { id: true, title: true, price: true, currency: true } },
      request: { select: { offerPrice: true } },
      delivery: { select: { id: true, status: true } },
    },
  });
  if (!transaction) throw notFound('That transaction no longer exists.');
  if (transaction.participantId !== userId) {
    throw forbidden('Only the buyer can set the delivery address.');
  }
  if (transaction.status !== 'ACTIVE') throw conflict('This transaction is already closed.');
  if (transaction.transactionType !== 'RESALE_INTEREST') {
    throw badRequest('Only sales are delivered. Exchanges, donations and repairs are arranged between members.');
  }
  if (transaction.delivery && transaction.delivery.status !== 'CANCELLED') {
    throw conflict('This order already has a delivery address.');
  }

  const offer = transaction.request?.offerPrice;
  const amount = offer && Number(offer) > 0 ? Number(offer) : Number(transaction.listing.price ?? 0);
  if (!(amount > 0)) throw badRequest('This listing has no price to collect.');

  const row = await prisma.delivery.create({
    data: {
      transactionId: transaction.id,
      listingId: transaction.listingId,
      buyerId: userId,
      sellerId: transaction.ownerId,
      amount: new Prisma.Decimal(amount),
      currency: transaction.listing.currency || 'BDT',
      ...addressData(address),
    },
    include,
  });

  const buyer = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } });
  await notificationService.notify(prisma, {
    userId: transaction.ownerId,
    type: 'REQUEST_STATUS',
    title: 'A buyer placed a delivery order',
    message: `${buyer.name} bought “${transaction.listing.title}” — cash on delivery of ${row.currency} ${amount}. Deliver to ${address.recipientName}, ${address.addressLine1}, ${address.city}.`,
    href: '/app/transactions',
    relatedEntityId: transaction.id,
    relatedEntityType: 'circular-transaction',
  });

  return serializeDelivery(row as DeliveryWithRelations);
}

/** Marked collected. Called from `transaction.complete()` so the money and the handover agree. */
export async function markDeliveredInTx(
  tx: Prisma.TransactionClient,
  transactionId: string,
): Promise<void> {
  const delivery = await tx.delivery.findUnique({
    where: { transactionId },
    select: { id: true, status: true, buyerId: true, amount: true, currency: true },
  });
  // A legacy order may still complete straight from DUE; a two-party one comes from DISPATCHED.
  if (!delivery || !['DUE', 'DISPATCHED'].includes(delivery.status)) return;

  await tx.delivery.update({
    where: { id: delivery.id },
    data: { status: 'DELIVERED', deliveredAt: new Date() },
  });

  await notificationService.notify(tx, {
    userId: delivery.buyerId,
    type: 'SUSTAINABILITY',
    title: 'Delivered',
    message: `Your order arrived and ${delivery.currency} ${Number(delivery.amount)} was collected on delivery.`,
    href: '/app/transactions',
    relatedEntityId: delivery.id,
    relatedEntityType: 'delivery',
  });
}

/**
 * The seller saying the garment is on its way — the first half of a two-party handover.
 *
 * Only the seller can do this, and only from DUE. The order is not complete: nothing is collected
 * and no activity is logged until the buyer confirms receipt.
 */
export async function markDispatchedInTx(
  tx: Prisma.TransactionClient,
  transactionId: string,
): Promise<void> {
  const delivery = await tx.delivery.findUnique({
    where: { transactionId },
    select: { id: true, status: true, buyerId: true, amount: true, currency: true },
  });
  if (!delivery || delivery.status !== 'DUE') return;

  await tx.delivery.update({
    where: { id: delivery.id },
    data: { status: 'DISPATCHED', dispatchedAt: new Date() },
  });

  await notificationService.notify(tx, {
    userId: delivery.buyerId,
    type: 'SUSTAINABILITY',
    title: 'On its way',
    message: `Your order is on its way. Confirm when it arrives and ${delivery.currency} ${Number(delivery.amount)} is collected on delivery.`,
    href: '/app/transactions',
    relatedEntityId: delivery.id,
    relatedEntityType: 'delivery',
  });
}

export async function cancelInTx(
  tx: Prisma.TransactionClient,
  transactionId: string,
): Promise<void> {
  const delivery = await tx.delivery.findUnique({
    where: { transactionId },
    select: { id: true, status: true, buyerId: true },
  });
  if (!delivery || !['DUE', 'DISPATCHED'].includes(delivery.status)) return;

  /*
   * A order the courier already left with is returned, not cancelled: the garment never reached the
   * buyer, so the seller keeps it and the listing goes back up.
   */
  const returned = delivery.status === 'DISPATCHED';

  await tx.delivery.update({
    where: { id: delivery.id },
    data: { status: returned ? 'RETURNED' : 'CANCELLED', cancelledAt: new Date() },
  });

  await notificationService.notify(tx, {
    userId: delivery.buyerId,
    type: 'REQUEST_STATUS',
    title: returned ? 'Delivery returned' : 'Delivery cancelled',
    message: returned
      ? 'You declined the delivery, so the garment goes back to the seller and no cash is due.'
      : 'The sale was cancelled, so nothing will be delivered and no cash is due.',
    href: '/app/transactions',
    relatedEntityId: delivery.id,
    relatedEntityType: 'delivery',
  });
}

export async function listMine(userId: string): Promise<Delivery[]> {
  const rows = await prisma.delivery.findMany({
    where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
    orderBy: { createdAt: 'desc' },
    include,
  });
  return rows.map((row) => serializeDelivery(row as DeliveryWithRelations));
}

/**
 * Sales totals for the seller, from the delivery rows themselves: what is out for delivery with cash
 * still to collect, and what has been delivered and paid for.
 */
export async function summary(userId: string) {
  const rows = await prisma.delivery.findMany({
    where: { sellerId: userId },
    select: { amount: true, status: true, currency: true },
  });

  const total = (state: Delivery['status']) =>
    rows
      .filter((row) => deliveryStatusMap.toApi(row.status) === state)
      .reduce((sum, row) => sum + Number(row.amount), 0);

  const count = (state: Delivery['status']) =>
    rows.filter((row) => deliveryStatusMap.toApi(row.status) === state).length;

  return {
    collected: total('Delivered'),
    collectedCount: count('Delivered'),
    due: total('Due') + total('Dispatched'),
    dueCount: count('Due') + count('Dispatched'),
    currency: rows[0]?.currency ?? 'BDT',
  };
}
