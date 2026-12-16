/**
 * Wardrobe domain logic.
 *
 * Every query is scoped by `userId` taken from the session — a client can never
 * reach another user's clothing by guessing an id.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { badRequest, conflict, notFound } from '../utils/errors';
import { serializeClothingItem, type ClothingItemWithRelations } from '../utils/serializers';
import { categoryMap, colorFamilyMap, conditionMap, lifeCycleStatusMap, patternMap, styleTagMap } from '../utils/enums';
import * as notificationService from './notification.service';
import type { ClothingItem, WardrobeFilters } from '../types/api';

/** Statuses that mean the garment has left the user's wardrobe. */
const DEPARTED_ITEM_STATUSES: readonly string[] = ['DONATED', 'EXCHANGED', 'RESOLD', 'RECYCLED'];

const withRelations = {
  analyses: { orderBy: { createdAt: 'desc' as const }, take: 1 },
  wearEvents: { orderBy: { wornAt: 'desc' as const }, take: 50 },
};

export interface WardrobeQuery extends WardrobeFilters {
  page?: number;
  pageSize?: number;
}

export async function list(userId: string, filters: WardrobeQuery = {}) {
  const where: Prisma.ClothingItemWhereInput = { userId };

  if (filters.search?.trim()) {
    const search = filters.search.trim();
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { color: { contains: search, mode: 'insensitive' } },
      { brand: { contains: search, mode: 'insensitive' } },
      { material: { contains: search, mode: 'insensitive' } },
      { notes: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (filters.categories?.length) {
    where.category = { in: filters.categories.map((c) => categoryMap.toDb(c)) };
  }
  if (filters.colorFamilies?.length) {
    where.colorFamily = { in: filters.colorFamilies.map((c) => colorFamilyMap.toDb(c)) };
  }
  if (filters.conditions?.length) {
    where.condition = { in: filters.conditions.map((c) => conditionMap.toDb(c)) };
  }
  if (filters.lifeCycleStatuses?.length) {
    where.lifecycleStatus = { in: filters.lifeCycleStatuses.map((s) => lifeCycleStatusMap.toDb(s)) };
  }

  const orderBy: Prisma.ClothingItemOrderByWithRelationInput =
    filters.sort === 'oldest'
      ? { createdAt: 'asc' }
      : filters.sort === 'name'
        ? { name: 'asc' }
        : { createdAt: 'desc' };

  const rows = await prisma.clothingItem.findMany({ where, orderBy, include: withRelations });

  // Wear-count sorting is applied in memory because it is derived from a
  // relation count rather than a column.
  const serialized = rows.map((row) => serializeClothingItem(row as ClothingItemWithRelations));
  if (filters.sort === 'most-worn') serialized.sort((a, b) => b.wearCount - a.wearCount);
  if (filters.sort === 'least-worn') serialized.sort((a, b) => a.wearCount - b.wearCount);

  return serialized;
}

export async function get(userId: string, id: string): Promise<ClothingItem> {
  const row = await prisma.clothingItem.findFirst({
    where: { id, userId },
    include: withRelations,
  });
  if (!row) throw notFound('That item is not in your wardrobe.');
  return serializeClothingItem(row as ClothingItemWithRelations);
}

export interface CreateClothingInput {
  name: string;
  category: string;
  color: string;
  colorFamily: string;
  pattern?: string;
  style?: string[];
  material?: string;
  condition: string;
  brand?: string;
  size?: string;
  imageUrl: string;
  notes?: string;
  lifeCycleStatus?: string;
}

export async function create(userId: string, input: CreateClothingInput): Promise<ClothingItem> {
  // Client-supplied image URLs must belong to this user's own uploads.
  const asset = await prisma.uploadAsset.findFirst({
    where: { userId, url: input.imageUrl },
    select: { id: true, publicId: true },
  });
  if (!asset) {
    throw badRequest(
      'That image has not been uploaded through ReWear. Upload the photo again and retry.',
    );
  }

  const row = await prisma.clothingItem.create({
    data: {
      userId,
      name: input.name.trim(),
      category: categoryMap.toDb(input.category),
      color: input.color.trim(),
      colorFamily: colorFamilyMap.toDb(input.colorFamily),
      pattern: patternMap.toDb(input.pattern ?? 'Solid'),
      style: (input.style ?? []).map((s) => styleTagMap.toDb(s)),
      material: input.material?.trim() || null,
      condition: conditionMap.toDb(input.condition),
      brand: input.brand?.trim() || null,
      size: input.size?.trim() || null,
      imageUrl: input.imageUrl,
      imagePublicId: asset.publicId,
      notes: input.notes?.trim() || null,
      lifecycleStatus: lifeCycleStatusMap.toDb(input.lifeCycleStatus ?? 'In wardrobe'),
    },
    include: withRelations,
  });

  return serializeClothingItem(row as ClothingItemWithRelations);
}

export async function update(userId: string, id: string, patch: Partial<CreateClothingInput>) {
  const existing = await prisma.clothingItem.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) throw notFound('That item is not in your wardrobe.');

  const data: Prisma.ClothingItemUpdateInput = {};
  if (patch.name !== undefined) data.name = patch.name.trim();
  if (patch.category !== undefined) data.category = categoryMap.toDb(patch.category);
  if (patch.color !== undefined) data.color = patch.color.trim();
  if (patch.colorFamily !== undefined) data.colorFamily = colorFamilyMap.toDb(patch.colorFamily);
  if (patch.pattern !== undefined) data.pattern = patternMap.toDb(patch.pattern);
  if (patch.style !== undefined) data.style = patch.style.map((s) => styleTagMap.toDb(s));
  if (patch.material !== undefined) data.material = patch.material?.trim() || null;
  if (patch.condition !== undefined) data.condition = conditionMap.toDb(patch.condition);
  if (patch.brand !== undefined) data.brand = patch.brand?.trim() || null;
  if (patch.size !== undefined) data.size = patch.size?.trim() || null;
  if (patch.notes !== undefined) data.notes = patch.notes?.trim() || null;
  if (patch.lifeCycleStatus !== undefined) {
    data.lifecycleStatus = lifeCycleStatusMap.toDb(patch.lifeCycleStatus);
  }
  if (patch.imageUrl !== undefined) {
    const asset = await prisma.uploadAsset.findFirst({
      where: { userId, url: patch.imageUrl },
      select: { id: true, publicId: true },
    });
    if (!asset) throw badRequest('That image has not been uploaded through ReWear.');
    data.imageUrl = patch.imageUrl;
    data.imagePublicId = asset.publicId;
  }

  const row = await prisma.clothingItem.update({
    where: { id },
    data,
    include: withRelations,
  });
  return serializeClothingItem(row as ClothingItemWithRelations);
}

/**
 * Deleting an item keeps history intact: listings are detached (SetNull) and
 * completed transactions keep their own records. Only items that are not tied
 * to an open transaction may be removed.
 */
export async function remove(userId: string, id: string) {
  const item = await prisma.clothingItem.findFirst({
    where: { id, userId },
    select: {
      id: true,
      listings: { where: { status: 'ACTIVE' }, select: { id: true } },
    },
  });
  if (!item) throw notFound('That item is not in your wardrobe.');

  const openRequest = await prisma.marketplaceRequest.count({
    where: { listingId: { in: item.listings.map((l) => l.id) }, status: { in: ['PENDING', 'ACCEPTED'] } },
  });
  if (openRequest > 0) {
    throw conflict(
      'This item is attached to an active listing with an open request. Resolve the request or deactivate the listing first.',
    );
  }

  // Detach active listings rather than silently deleting someone's marketplace post.
  await prisma.$transaction([
    prisma.marketplaceListing.updateMany({
      where: { clothingItemId: id, ownerId: userId, status: { in: ['ACTIVE', 'PENDING'] } },
      data: { status: 'INACTIVE', clothingItemId: null },
    }),
    prisma.clothingItem.delete({ where: { id } }),
  ]);
}

/** Records a wear event and the matching "Clothing reused" activity. */
export async function recordWear(userId: string, id: string, notes?: string) {
  const item = await prisma.clothingItem.findFirst({
    where: { id, userId },
    select: { id: true, name: true, lifecycleStatus: true },
  });
  if (!item) throw notFound('That item is not in your wardrobe.');

  /*
   * Rows are kept after a garment is given away, sold or swapped, because their analyses, wear events
   * and activities are history. Wearing one is not history — it would credit a garment the user no
   * longer owns.
   */
  if (DEPARTED_ITEM_STATUSES.includes(item.lifecycleStatus)) {
    throw badRequest(`“${item.name}” has left your wardrobe, so it can no longer be logged as worn.`);
  }

  const wornAt = new Date();

  return prisma.$transaction(async (tx) => {
    await tx.wearEvent.create({ data: { userId, clothingItemId: id, wornAt, notes } });

    await notificationService.logActivity(tx, {
      userId,
      activityType: 'CLOTHING_REUSED',
      description: `Wore ${item.name} again instead of buying something new.`,
      clothingItemId: id,
      activityDate: wornAt,
      dedupeKey: `wear:${id}:${wornAt.toISOString().slice(0, 10)}`, // once per item per day
    });

    const row = await tx.clothingItem.findUniqueOrThrow({
      where: { id },
      include: withRelations,
    });
    return serializeClothingItem(row as ClothingItemWithRelations);
  });
}

/**
 * Completing a repair or a donation is what earns the circular credit, so these write the activity
 * row themselves.
 *
 * The browser used to handle this: `completeRepair` fell through to the demo implementation even in
 * API mode, so it patched the item's status on the server and then logged the activity into the
 * visitor's own localStorage — where nothing reads it. The item changed, the Sustainability page did
 * not, and the action was silently lost.
 */
export async function completeRepair(userId: string, id: string) {
  return recordLifecycleActivity(userId, id, {
    status: 'IN_WARDROBE',
    activityType: 'CLOTHING_REPAIRED',
    description: (name) => `Repaired ${name} instead of replacing it.`,
    prefix: 'repair',
  });
}

export async function completeDonation(userId: string, id: string) {
  return recordLifecycleActivity(userId, id, {
    status: 'DONATED',
    activityType: 'CLOTHING_DONATED',
    description: (name) => `Donated ${name} to another member.`,
    prefix: 'donation',
  });
}

async function recordLifecycleActivity(
  userId: string,
  id: string,
  options: {
    status: 'IN_WARDROBE' | 'DONATED';
    activityType: 'CLOTHING_REPAIRED' | 'CLOTHING_DONATED';
    description: (name: string) => string;
    prefix: string;
  },
) {
  const item = await prisma.clothingItem.findFirst({
    where: { id, userId },
    select: { id: true, name: true },
  });
  if (!item) throw notFound('That item is not in your wardrobe.');

  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const row = await tx.clothingItem.update({
      where: { id },
      data: { lifecycleStatus: options.status },
      include: withRelations,
    });

    await notificationService.logActivity(tx, {
      userId,
      activityType: options.activityType,
      description: options.description(item.name),
      clothingItemId: id,
      activityDate: now,
      // One credit per item per day, matching the wear event's rule.
      dedupeKey: `${options.prefix}:${id}:${now.toISOString().slice(0, 10)}`,
    });

    return serializeClothingItem(row as ClothingItemWithRelations);
  });
}

export async function counts(userId: string) {
  const [total, inWardrobe, needsRepair, listed] = await Promise.all([
    prisma.clothingItem.count({ where: { userId } }),
    prisma.clothingItem.count({ where: { userId, lifecycleStatus: 'IN_WARDROBE' } }),
    prisma.clothingItem.count({ where: { userId, lifecycleStatus: 'NEEDS_REPAIR' } }),
    prisma.clothingItem.count({ where: { userId, lifecycleStatus: 'LISTED' } }),
  ]);
  return { total, inWardrobe, needsRepair, listed };
}
