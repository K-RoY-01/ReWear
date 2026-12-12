/**
 * Notifications and sustainability ledger writers.
 *
 * Both are called from inside the same Prisma transaction as the business
 * change that caused them, so a notification or activity can never describe a
 * state the database does not actually hold.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

type Tx = Prisma.TransactionClient;

export interface NotificationInput {
  userId: string;
  type:
    | 'REQUEST_RECEIVED'
    | 'REQUEST_STATUS'
    | 'LISTING'
    | 'ANALYSIS'
    | 'OUTFIT'
    | 'SUSTAINABILITY'
    | 'SYSTEM';
  title: string;
  message: string;
  href?: string;
  relatedEntityId?: string;
  relatedEntityType?: string;
}

/** Notifications are never created for the actor who performed the action. */
export async function notify(tx: Tx, input: NotificationInput) {
  return tx.appNotification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      href: input.href,
      relatedEntityId: input.relatedEntityId,
      relatedEntityType: input.relatedEntityType,
    },
  });
}

export async function notifyMany(tx: Tx, inputs: NotificationInput[]) {
  for (const input of inputs) {
    await notify(tx, input);
  }
}

export interface ActivityInput {
  userId: string;
  activityType: Prisma.SustainabilityActivityCreateInput['activityType'];
  description: string;
  clothingItemId?: string | null;
  transactionId?: string | null;
  activityDate?: Date;
  metadata?: Prisma.InputJsonValue;
  /**
   * Idempotency key. Two attempts to log the same business event resolve to one
   * row, so completing a transaction twice cannot double-count the activity.
   */
  dedupeKey: string;
}

/**
 * Writes a sustainability activity exactly once per `dedupeKey`. Safe to call
 * inside a transaction or on its own.
 */
export async function logActivity(tx: Tx, input: ActivityInput) {
  const existing = await tx.sustainabilityActivity.findUnique({
    where: { dedupeKey: input.dedupeKey },
    select: { id: true },
  });
  if (existing) return { created: false as const, id: existing.id };

  const activity = await tx.sustainabilityActivity.create({
    data: {
      userId: input.userId,
      activityType: input.activityType,
      description: input.description,
      clothingItemId: input.clothingItemId ?? null,
      transactionId: input.transactionId ?? null,
      activityDate: input.activityDate ?? new Date(),
      metadata: input.metadata ?? {},
      dedupeKey: input.dedupeKey,
    },
  });

  return { created: true as const, id: activity.id };
}

export async function findAll(userId: string) {
  return prisma.appNotification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}

export async function unreadCount(userId: string) {
  return prisma.appNotification.count({ where: { userId, isRead: false } });
}

export async function markRead(userId: string, id: string) {
  const result = await prisma.appNotification.updateMany({
    where: { id, userId },
    data: { isRead: true },
  });
  return result.count > 0;
}

export async function markAllRead(userId: string) {
  const result = await prisma.appNotification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
  return result.count;
}

export async function remove(userId: string, id: string) {
  const result = await prisma.appNotification.deleteMany({ where: { id, userId } });
  return result.count > 0;
}
