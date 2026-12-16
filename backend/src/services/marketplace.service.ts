/**
 * Circular fashion marketplace — listings.
 *
 * Ownership rules:
 *  - only the owner can edit, deactivate or delete a listing;
 *  - a listing attached to an open request cannot be silently deleted;
 *  - listing images must have been uploaded by the same user;
 *  - completed transactions are never deleted with the listing.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors';
import {
  categoryMap,
  conditionMap,
  listingStatusMap,
  listingTypeMap,
} from '../utils/enums';
import { serializeListing } from '../utils/serializers';
import * as deliveryService from './delivery.service';
import type { Delivery, DeliveryAddress, ListingType, MarketplaceFilters, MarketplaceListing } from '../types/api';

export interface ListingQuery extends MarketplaceFilters {
  page?: number;
  pageSize?: number;
}

const ownerSelect = {
  owner: { select: { id: true, name: true, avatarUrl: true, location: true, createdAt: true } },
} as const;

export async function list(filters: ListingQuery = {}) {
  const where: Prisma.MarketplaceListingWhereInput = {
    status: filters.status ? listingStatusMap.toDb(filters.status) : 'ACTIVE',
  };

  if (filters.search?.trim()) {
    const search = filters.search.trim();
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { brand: { contains: search, mode: 'insensitive' } },
      { location: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (filters.categories?.length) {
    where.category = { in: filters.categories.map((c) => categoryMap.toDb(c)) };
  }
  if (filters.conditions?.length) {
    where.condition = { in: filters.conditions.map((c) => conditionMap.toDb(c)) };
  }
  if (filters.listingTypes?.length) {
    where.listingType = { in: filters.listingTypes.map((t) => listingTypeMap.toDb(t)) };
  }
  if (filters.location?.trim()) {
    where.location = { contains: filters.location.trim(), mode: 'insensitive' };
  }
  if (filters.sellerId) where.ownerId = filters.sellerId;

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.price = {
      ...(filters.minPrice !== undefined ? { gte: new Prisma.Decimal(filters.minPrice) } : {}),
      ...(filters.maxPrice !== undefined ? { lte: new Prisma.Decimal(filters.maxPrice) } : {}),
    };
  }

  const orderBy: Prisma.MarketplaceListingOrderByWithRelationInput =
    filters.sort === 'oldest'
      ? { createdAt: 'asc' }
      : filters.sort === 'price-low'
        ? { price: 'asc' }
        : filters.sort === 'price-high'
          ? { price: 'desc' }
          : filters.sort === 'condition'
            ? { condition: 'asc' }
            : { createdAt: 'desc' };

  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 12;

  const [total, rows] = await Promise.all([
    prisma.marketplaceListing.count({ where }),
    prisma.marketplaceListing.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: ownerSelect,
    }),
  ]);

  return {
    items: rows.map(serializeListing),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
    },
  };
}

export async function listMine(userId: string): Promise<MarketplaceListing[]> {
  const rows = await prisma.marketplaceListing.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
    include: ownerSelect,
  });
  return rows.map(serializeListing);
}

export async function getById(id: string, viewerId?: string): Promise<MarketplaceListing> {
  const row = await prisma.marketplaceListing.findUnique({
    where: { id },
    include: ownerSelect,
  });
  if (!row) throw notFound('That listing is no longer available.');

  // Inactive listings stay visible to their owner only.
  if (row.status === 'INACTIVE' && row.ownerId !== viewerId) {
    throw notFound('That listing is no longer available.');
  }
  return serializeListing(row);
}

/** Idempotent view counter (owner views are not counted). */
export async function registerView(id: string, viewerId?: string) {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id },
    select: { ownerId: true },
  });
  if (!listing || listing.ownerId === viewerId) return;
  await prisma.marketplaceListing.update({ where: { id }, data: { views: { increment: 1 } } });
}

export interface ListingInput {
  title: string;
  description: string;
  category: string;
  condition: string;
  listingType: ListingType;
  location: string;
  images: string[];
  price?: number;
  exchangePreference?: string;
  donationNote?: string;
  repairServiceType?: string;
  repairTurnaround?: string;
  repairIncludes?: string[];
  size?: string;
  brand?: string;
  wardrobeItemId?: string | null;
}

async function assertImagesOwned(userId: string, images: string[]) {
  if (images.length === 0) throw badRequest('Add at least one photo of the item.');
  const owned = await prisma.uploadAsset.findMany({
    where: { userId, url: { in: images } },
    select: { url: true },
  });
  const ownedSet = new Set(owned.map((asset) => asset.url));
  const unknown = images.filter((url) => !ownedSet.has(url));
  if (unknown.length > 0) {
    throw badRequest('Every listing photo must be uploaded through ReWear.', { unknown });
  }
}

function validateTypeSpecific(input: ListingInput) {
  if (input.listingType === 'Sale') {
    if (input.price === undefined || Number.isNaN(input.price) || input.price < 0) {
      throw badRequest('Resale listings need a price.');
    }
  }
  if (input.listingType === 'Exchange' && !input.exchangePreference?.trim()) {
    throw badRequest('Exchange listings need to say what you would accept in return.');
  }
  if (input.listingType === 'Repair' && !input.repairServiceType?.trim()) {
    throw badRequest('Repair listings need the service type.');
  }
}

export async function create(userId: string, input: ListingInput): Promise<MarketplaceListing> {
  validateTypeSpecific(input);
  await assertImagesOwned(userId, input.images);

  let clothingItemId: string | null = null;
  if (input.wardrobeItemId) {
    const item = await prisma.clothingItem.findFirst({
      where: { id: input.wardrobeItemId, userId },
      select: { id: true, name: true, lifecycleStatus: true },
    });
    if (!item) throw badRequest('That wardrobe item is not yours.');
    /*
     * A garment that has already been sold, swapped, donated or recycled cannot go back on the
     * marketplace. The row stays so the history reads correctly; listing it again would offer
     * something the user no longer has.
     */
    if (['DONATED', 'EXCHANGED', 'RESOLD', 'RECYCLED'].includes(item.lifecycleStatus)) {
      throw badRequest(`“${item.name}” has already left your wardrobe, so it cannot be listed again.`);
    }
    clothingItemId = item.id;
  }

  const row = await prisma.$transaction(async (tx) => {
    const listing = await tx.marketplaceListing.create({
      data: {
        ownerId: userId,
        clothingItemId,
        title: input.title.trim(),
        description: input.description.trim(),
        category: categoryMap.toDb(input.category),
        condition: conditionMap.toDb(input.condition),
        listingType: listingTypeMap.toDb(input.listingType),
        price: input.price !== undefined ? new Prisma.Decimal(input.price) : null,
        location: input.location.trim(),
        imageUrls: input.images,
        exchangePreference: input.exchangePreference?.trim() || null,
        donationNote: input.donationNote?.trim() || null,
        repairServiceType: input.repairServiceType?.trim() || null,
        repairTurnaround: input.repairTurnaround?.trim() || null,
        repairIncludes: input.repairIncludes ?? [],
        size: input.size?.trim() || null,
        brand: input.brand?.trim() || null,
      },
      include: ownerSelect,
    });

    if (clothingItemId) {
      await tx.clothingItem.update({
        where: { id: clothingItemId },
        data: { lifecycleStatus: 'LISTED' },
      });
    }
    return listing;
  });

  return serializeListing(row);
}

/**
 * Instant buy.
 *
 * A sale is the one listing type where the buyer does not need the owner's permission, so tapping
 * "Buy now" opens the transaction itself: the listing is reserved, competing requests are closed,
 * and the cash-on-delivery order is created from the address the buyer typed. The garment is not
 * marked sold here — that still waits for the delivery, exactly like every other transaction.
 */
export async function purchase(
  userId: string,
  listingId: string,
  address: DeliveryAddress,
): Promise<{ transactionId: string; delivery: Delivery }> {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    select: { id: true, ownerId: true, listingType: true, status: true, price: true, title: true },
  });
  if (!listing) throw notFound('That listing no longer exists.');
  if (listing.ownerId === userId) throw badRequest('You cannot buy your own listing.');
  if (listing.listingType !== 'RESALE') {
    throw badRequest('Only sale listings can be bought directly — send a request instead.');
  }
  if (listing.status !== 'ACTIVE') {
    throw conflict('This listing is no longer available.');
  }
  if (!listing.price || Number(listing.price) <= 0) {
    throw badRequest('This listing has no price to pay.');
  }

  const transaction = await prisma.$transaction(async (tx) => {
    const created = await tx.circularTransaction.create({
      data: {
        listingId: listing.id,
        ownerId: listing.ownerId,
        participantId: userId,
        transactionType: 'RESALE_INTEREST',
        status: 'ACTIVE',
      },
      select: { id: true },
    });

    // Reserved while the buyer pays: nobody else can buy it or be accepted for it.
    await tx.marketplaceListing.update({
      where: { id: listing.id },
      data: { status: 'PENDING' },
    });

    // Requests that were still pending can no longer be accepted, so they are closed rather than
    // left looking actionable in someone's inbox.
    await tx.marketplaceRequest.updateMany({
      where: { listingId: listing.id, status: 'PENDING' },
      data: { status: 'REJECTED', respondedAt: new Date() },
    });

    return created;
  });

  try {
    // The address is validated before anything is created, so a bad form never reserves a listing.
    const delivery = await deliveryService.create(userId, transaction.id, address);
    return { transactionId: transaction.id, delivery };
  } catch (error) {
    // Nothing was ordered, so the reservation is undone rather than left holding the listing hostage.
    await prisma.$transaction(async (tx) => {
      await tx.circularTransaction.update({
        where: { id: transaction.id },
        data: { status: 'CANCELLED' },
      });
      await tx.marketplaceListing.update({
        where: { id: listing.id },
        data: { status: 'ACTIVE' },
      });
    });
    throw error;
  }
}

export async function update(userId: string, id: string, patch: Partial<ListingInput>) {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id },
    select: { id: true, ownerId: true, listingType: true, status: true, price: true, exchangePreference: true, repairServiceType: true },
  });
  if (!listing) throw notFound('That listing no longer exists.');
  if (listing.ownerId !== userId) throw forbidden('You can only edit your own listings.');

  const openRequests = await prisma.marketplaceRequest.count({
    where: { listingId: id, status: { in: ['PENDING', 'ACCEPTED'] } },
  });

  const data: Prisma.MarketplaceListingUpdateInput = {};
  if (patch.title !== undefined) data.title = patch.title.trim();
  if (patch.description !== undefined) data.description = patch.description.trim();
  if (patch.category !== undefined) data.category = categoryMap.toDb(patch.category);
  if (patch.condition !== undefined) data.condition = conditionMap.toDb(patch.condition);
  if (patch.location !== undefined) data.location = patch.location.trim();
  if (patch.size !== undefined) data.size = patch.size?.trim() || null;
  if (patch.brand !== undefined) data.brand = patch.brand?.trim() || null;
  if (patch.exchangePreference !== undefined) data.exchangePreference = patch.exchangePreference?.trim() || null;
  if (patch.donationNote !== undefined) data.donationNote = patch.donationNote?.trim() || null;
  if (patch.repairServiceType !== undefined) data.repairServiceType = patch.repairServiceType?.trim() || null;
  if (patch.repairTurnaround !== undefined) data.repairTurnaround = patch.repairTurnaround?.trim() || null;
  if (patch.repairIncludes !== undefined) data.repairIncludes = patch.repairIncludes;

  if (patch.images !== undefined) {
    await assertImagesOwned(userId, patch.images);
    data.imageUrls = patch.images;
  }

  if (patch.wardrobeItemId !== undefined) {
    if (patch.wardrobeItemId === null) {
      data.clothingItem = { disconnect: true };
    } else {
      const item = await prisma.clothingItem.findFirst({
        where: { id: patch.wardrobeItemId, userId },
        select: { id: true },
      });
      if (!item) throw badRequest('That wardrobe item is not yours.');
      data.clothingItem = { connect: { id: item.id } };
      // A linked, active listing means the item is on the marketplace.
      await prisma.clothingItem.update({
        where: { id: item.id },
        data: { lifecycleStatus: 'LISTED' },
      });
    }
  }

  if (patch.price !== undefined) {
    if (openRequests > 0 && listing.price && Number(listing.price) !== patch.price) {
      throw conflict(
        'This listing has an open request. Resolve it before changing the price.',
      );
    }
    data.price = new Prisma.Decimal(patch.price);
  }

  if (
    patch.listingType !== undefined &&
    patch.listingType !== (listingTypeMap.toApi(listing.listingType) as ListingType)
  ) {
    if (openRequests > 0) {
      throw conflict('You cannot change the listing type while a request is open.');
    }
    data.listingType = listingTypeMap.toDb(patch.listingType);
  }

  // Re-validate the resulting combination.
  const merged: ListingInput = {
    title: (data.title as string) ?? '',
    description: (data.description as string) ?? '',
    category: patch.category ?? 'Others',
    condition: patch.condition ?? 'Good',
    listingType: patch.listingType ?? (listingTypeMap.toApi(listing.listingType) as ListingType),
    location: patch.location ?? '',
    images: patch.images ?? [],
    price: patch.price ?? (listing.price ? Number(listing.price) : undefined),
    exchangePreference: patch.exchangePreference ?? listing.exchangePreference ?? undefined,
    repairServiceType: patch.repairServiceType ?? listing.repairServiceType ?? undefined,
  };
  validateTypeSpecific(merged);

  const row = await prisma.marketplaceListing.update({
    where: { id },
    data,
    include: ownerSelect,
  });
  return serializeListing(row);
}

/** ACTIVE ⇄ INACTIVE only. PENDING/COMPLETED are driven by transactions. */
export async function setStatus(userId: string, id: string, status: 'Active' | 'Inactive') {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id },
    select: { id: true, ownerId: true, status: true },
  });
  if (!listing) throw notFound('That listing no longer exists.');
  if (listing.ownerId !== userId) throw forbidden('You can only change your own listings.');

  if (listing.status === 'PENDING' || listing.status === 'COMPLETED') {
    throw conflict('A listing in escrow cannot be reactivated or deactivated.');
  }

  const row = await prisma.marketplaceListing.update({
    where: { id },
    data: { status: status === 'Active' ? 'ACTIVE' : 'INACTIVE' },
    include: ownerSelect,
  });
  return serializeListing(row);
}

export async function remove(userId: string, id: string) {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id },
    select: {
      id: true,
      ownerId: true,
      clothingItemId: true,
      transactions: { select: { id: true, status: true } },
      requests: { where: { status: 'PENDING' }, select: { id: true } },
    },
  });
  if (!listing) throw notFound('That listing no longer exists.');
  if (listing.ownerId !== userId) throw forbidden('You can only remove your own listings.');

  if (listing.transactions.some((transaction) => transaction.status !== 'CANCELLED')) {
    throw conflict(
      'This listing has transaction history and cannot be deleted. Deactivate it instead.',
    );
  }

  await prisma.$transaction(async (tx) => {
    // Pending requests are withdrawn rather than silently orphaned.
    if (listing.requests.length > 0) {
      await tx.marketplaceRequest.updateMany({
        where: { id: { in: listing.requests.map((request) => request.id) } },
        data: { status: 'CANCELLED', respondedAt: new Date() },
      });
    }
    if (listing.clothingItemId) {
      await tx.clothingItem.update({
        where: { id: listing.clothingItemId },
        data: { lifecycleStatus: 'IN_WARDROBE' },
      });
    }
    await tx.marketplaceListing.delete({ where: { id } });
  });
}

export async function locations(): Promise<string[]> {
  const rows = await prisma.marketplaceListing.findMany({
    where: { status: 'ACTIVE' },
    distinct: ['location'],
    select: { location: true },
    orderBy: { location: 'asc' },
    take: 50,
  });
  return rows.map((row) => row.location).filter(Boolean);
}
