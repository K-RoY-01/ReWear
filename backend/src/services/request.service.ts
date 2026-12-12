/**
 * Marketplace requests.
 *
 * State machine (PENDING → ACCEPTED → COMPLETED, or PENDING → REJECTED /
 * CANCELLED) with permissions enforced server-side:
 *   - a user cannot request their own listing;
 *   - only the listing owner accepts or rejects;
 *   - only the requester cancels;
 *   - one open request per (listing, requester) — also enforced by a partial
 *     unique index so concurrent requests cannot slip through;
 *   - a listing that is inactive/completed accepts no new requests.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors';
import { requestTypeForListing, requestStatusMap } from '../utils/enums';
import { serializeRequest, type RequestWithRelations } from '../utils/serializers';
import * as notificationService from './notification.service';
import type { MarketplaceRequest } from '../types/api';

const withRelations = {
  listing: { select: { id: true, title: true, imageUrls: true, listingType: true } },
  requester: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true } },
} as const;

export async function listMine(userId: string) {
  const [sent, received] = await Promise.all([
    prisma.marketplaceRequest.findMany({
      where: { requesterId: userId },
      orderBy: { createdAt: 'desc' },
      include: withRelations,
    }),
    prisma.marketplaceRequest.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'desc' },
      include: withRelations,
    }),
  ]);

  return {
    sent: sent.map((row) => serializeRequest(row as RequestWithRelations)),
    received: received.map((row) => serializeRequest(row as RequestWithRelations)),
  };
}

export async function listForListing(userId: string, listingId: string) {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    select: { ownerId: true },
  });
  if (!listing) throw notFound('That listing no longer exists.');
  if (listing.ownerId !== userId) {
    throw forbidden('Only the listing owner can review its requests.');
  }

  const rows = await prisma.marketplaceRequest.findMany({
    where: { listingId },
    orderBy: { createdAt: 'desc' },
    include: withRelations,
  });
  return rows.map((row) => serializeRequest(row as RequestWithRelations));
}

export async function getById(userId: string, id: string): Promise<MarketplaceRequest> {
  const row = await prisma.marketplaceRequest.findUnique({
    where: { id },
    include: withRelations,
  });
  if (!row) throw notFound('That request no longer exists.');
  if (row.requesterId !== userId && row.ownerId !== userId) {
    throw forbidden('You are not part of this request.');
  }
  return serializeRequest(row as RequestWithRelations);
}

export interface CreateRequestInput {
  userId: string;
  listingId: string;
  message?: string;
  offeredItemId?: string;
  /** A price the buyer is offering for a sale. Omitted means the asking price stands. */
  offerPrice?: number;
}

export async function create(input: CreateRequestInput): Promise<MarketplaceRequest> {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: input.listingId },
    select: {
      id: true,
      ownerId: true,
      listingType: true,
      status: true,
      title: true,
    },
  });
  if (!listing) throw notFound('That listing no longer exists.');
  if (listing.ownerId === input.userId) {
    throw badRequest('You cannot send a request for your own listing.');
  }
  if (listing.status !== 'ACTIVE') {
    throw conflict('This listing is not accepting requests right now.');
  }

  /*
   * An offer is only meaningful on a sale, and it has to be a real number — a request that says
   * "BDT 0" would otherwise book a delivery nobody pays for.
   */
  if (input.offerPrice !== undefined && input.offerPrice !== null) {
    if (listing.listingType !== 'RESALE') {
      throw badRequest('Only sale listings can take a price offer.');
    }
    if (!Number.isFinite(input.offerPrice) || input.offerPrice <= 0) {
      throw badRequest('Enter an offer above zero, or leave it empty to accept the asking price.');
    }
  }

  let offeredItemName: string | null = null;
  if (input.offeredItemId) {
    const offered = await prisma.clothingItem.findFirst({
      where: { id: input.offeredItemId, userId: input.userId },
      select: { id: true, name: true },
    });
    if (!offered) throw badRequest('The item you offered is not in your wardrobe.');
    offeredItemName = offered.name;
  }

  const request = await prisma.$transaction(async (tx) => {
    const open = await tx.marketplaceRequest.findFirst({
      where: {
        listingId: listing.id,
        requesterId: input.userId,
        status: { in: ['PENDING', 'ACCEPTED'] },
      },
      select: { id: true },
    });
    if (open) throw conflict('You already have an open request for this listing.');

    const createdRequest = await tx.marketplaceRequest.create({
      data: {
        listingId: listing.id,
        requesterId: input.userId,
        ownerId: listing.ownerId,
        requestType: requestTypeForListing(listing.listingType),
        message: input.message?.trim() || null,
        offeredItemId: input.offeredItemId ?? null,
        offeredItemName,
        offerPrice:
          input.offerPrice !== undefined && input.offerPrice !== null
            ? new Prisma.Decimal(input.offerPrice)
            : null,
      },
      include: withRelations,
    });

    const requester = await tx.user.findUniqueOrThrow({
      where: { id: input.userId },
      select: { name: true },
    });

    await notificationService.notify(tx, {
      userId: listing.ownerId,
      type: 'REQUEST_RECEIVED',
      title: 'New request on your listing',
      message: `${requester.name} sent a request for “${listing.title}”.`,
      href: '/app/requests',
      relatedEntityId: createdRequest.id,
      relatedEntityType: 'marketplace-request',
    });

    return createdRequest;
  });

  return serializeRequest(request as RequestWithRelations);
}

export async function respond(
  userId: string,
  id: string,
  status: 'Accepted' | 'Rejected' | 'Completed',
): Promise<MarketplaceRequest> {
  const request = await prisma.marketplaceRequest.findUnique({
    where: { id },
    include: { listing: { select: { id: true, title: true, status: true } } },
  });
  if (!request) throw notFound('That request no longer exists.');
  if (request.ownerId !== userId) {
    throw forbidden('Only the listing owner can respond to this request.');
  }
  if (request.status !== 'PENDING') {
    throw conflict(`This request is already ${requestStatusMap.toApi(request.status).toLowerCase()}.`);
  }
  if (status === 'Completed') {
    throw badRequest('Complete the circular transaction to finish this request.');
  }
  if (request.listing.status !== 'ACTIVE') {
    throw conflict('That listing is no longer active.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.marketplaceRequest.update({
      where: { id },
      data: { status: status === 'Accepted' ? 'ACCEPTED' : 'REJECTED', respondedAt: new Date() },
      include: withRelations,
    });

    if (status === 'Accepted') {
      // Accepting opens a transaction — it does NOT mean anything was handed over.
      await tx.circularTransaction.create({
        data: {
          listingId: request.listingId,
          requestId: request.id,
          ownerId: request.ownerId,
          participantId: request.requesterId,
          transactionType: request.requestType,
          status: 'ACTIVE',
        },
      });
      await tx.marketplaceListing.update({
        where: { id: request.listingId },
        data: { status: 'PENDING' },
      });
      // Other pending requests on this listing are no longer actionable.
      await tx.marketplaceRequest.updateMany({
        where: { listingId: request.listingId, status: 'PENDING', id: { not: request.id } },
        data: { status: 'REJECTED', respondedAt: new Date() },
      });
    }

    await notificationService.notify(tx, {
      userId: request.requesterId,
      type: 'REQUEST_STATUS',
      title: status === 'Accepted' ? 'Your request was accepted' : 'Your request was declined',
      message:
        status === 'Accepted'
          ? `“${request.listing.title}” — the owner accepted your request. Arrange the handover from Transactions.`
          : `“${request.listing.title}” — the owner declined your request.`,
      href: '/app/requests',
      relatedEntityId: request.id,
      relatedEntityType: 'marketplace-request',
    });

    return next;
  });

  return serializeRequest(updated as RequestWithRelations);
}

export async function cancel(userId: string, id: string): Promise<MarketplaceRequest> {
  const request = await prisma.marketplaceRequest.findUnique({
    where: { id },
    include: { listing: { select: { title: true } } },
  });
  if (!request) throw notFound('That request no longer exists.');
  if (request.requesterId !== userId) {
    throw forbidden('Only the person who sent a request can cancel it.');
  }
  if (request.status !== 'PENDING') {
    throw conflict('Only a pending request can be cancelled.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.marketplaceRequest.update({
      where: { id },
      data: { status: 'CANCELLED', respondedAt: new Date() },
      include: withRelations,
    });

    await notificationService.notify(tx, {
      userId: request.ownerId,
      type: 'REQUEST_STATUS',
      title: 'A request was withdrawn',
      message: `A requester cancelled their request for “${request.listing.title}”.`,
      href: '/app/requests',
      relatedEntityId: request.id,
      relatedEntityType: 'marketplace-request',
    });

    return next;
  });

  return serializeRequest(updated as RequestWithRelations);
}
