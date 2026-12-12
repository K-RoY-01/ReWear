/**
 * Fashion Sustainability Dashboard.
 *
 * Everything here is derived from real rows: wear events, completed
 * transactions, repair records, saved outfits and analysis history. There are
 * no hardcoded metrics and — deliberately — no carbon/water/waste estimates,
 * because ReWear has no defensible per-garment factor set. The dashboard shows
 * activity counts and cites third-party research instead.
 */
import { prisma } from '../config/prisma';
import { serializeActivity } from '../utils/serializers';
import { computeScore, SCORE_CALCULATION_VERSION, SCORE_RULES } from './sustainability-score.service';
import type {
  Achievement,
  ActivityType,
  SustainabilityActivity,
  SustainabilitySummary,
} from '../types/api';
import type { ActivityType as PrismaActivityType } from '@prisma/client';

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Local-time month key.
 *
 * Timestamps are stored in UTC, but "which month was this?" is a local question: an action logged at
 * 01:00 on 1 December in Dhaka is 19:00 on 30 November UTC, and bucketing by UTC filed it under the
 * previous month — invisible for most of the month, then wrong at every month boundary.
 */
function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function lastMonths(count: number) {
  const months: { key: string; label: string }[] = [];
  const now = new Date();
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    months.push({
      key: monthKey(date),
      /*
       * The full year, not two digits: "Dec 26" was read as 26 December by a real user. The axis
       * label must survive being the only thing on screen.
       */
      label: `${MONTH_LABELS[date.getMonth()]} ${date.getFullYear()}`,
    });
  }
  return months;
}

const ACHIEVEMENT_DEFS: {
  id: string;
  title: string;
  description: string;
  type: PrismaActivityType;
  target: number;
  label: string;
}[] = [
  {
    id: 'first-steps',
    title: 'First steps',
    description: 'Record your first circular action.',
    type: 'CLOTHING_REUSED',
    target: 1,
    label: '1 re-wear logged',
  },
  {
    id: 'reuse-regular',
    title: 'Reuse regular',
    description: 'Log ten re-wears of clothes you already own.',
    type: 'CLOTHING_REUSED',
    target: 10,
    label: '10 re-wears logged',
  },
  {
    id: 'mender',
    title: 'Mender',
    description: 'Complete three repairs instead of replacing garments.',
    type: 'CLOTHING_REPAIRED',
    target: 3,
    label: '3 repairs completed',
  },
  {
    id: 'generous',
    title: 'Generous wardrobe',
    description: 'Complete two donations through the marketplace.',
    type: 'CLOTHING_DONATED',
    target: 2,
    label: '2 donations completed',
  },
  {
    id: 'swapper',
    title: 'Swapper',
    description: 'Complete two exchanges with other members.',
    type: 'EXCHANGE_COMPLETED',
    target: 2,
    label: '2 exchanges completed',
  },
  {
    id: 'stylist',
    title: 'Wardrobe stylist',
    description: 'Save five outfits built from clothes you own.',
    type: 'OUTFIT_SAVED',
    target: 5,
    label: '5 outfits saved',
  },
];

export async function summary(userId: string): Promise<SustainabilitySummary> {
  const [activities, wardrobe, outfits, repairs, donations] = await Promise.all([
    prisma.sustainabilityActivity.findMany({
      where: { userId },
      orderBy: { activityDate: 'desc' },
      include: { clothingItem: { select: { name: true } } },
    }),
    prisma.clothingItem.findMany({
      where: { userId },
      select: {
        id: true,
        category: true,
        createdAt: true,
        _count: { select: { wearEvents: true } },
      },
    }),
    prisma.savedOutfit.findMany({
      where: { userId },
      select: { id: true, createdAt: true },
    }),
    prisma.repairRecord.findMany({ where: { userId }, select: { status: true } }),
    prisma.donationRecord.findMany({ where: { userId }, select: { status: true } }),
  ]);

  const countOf = (type: PrismaActivityType) =>
    activities.filter((activity) => activity.activityType === type).length;

  const reused = countOf('CLOTHING_REUSED');
  const repaired = countOf('CLOTHING_REPAIRED');
  const donated = countOf('CLOTHING_DONATED');
  const exchanges = countOf('EXCHANGE_COMPLETED');
  const resales = countOf('RESALE_COMPLETED');
  const upcycled = countOf('CLOTHING_UPCYCLED');
  const recycled = countOf('CLOTHING_RECYCLED');

  const months = lastMonths(6);
  const monthly = months.map((month) => {
    const inMonth = activities.filter(
      (activity) => monthKey(activity.activityDate) === month.key,
    );
    return {
      month: month.label,
      circular: inMonth.filter((activity) =>
        [
          'CLOTHING_REUSED',
          'CLOTHING_REPAIRED',
          'CLOTHING_DONATED',
          'EXCHANGE_COMPLETED',
          'RESALE_COMPLETED',
          'CLOTHING_UPCYCLED',
          'CLOTHING_RECYCLED',
        ].includes(activity.activityType),
      ).length,
      outfits: outfits.filter((outfit) => monthKey(outfit.createdAt) === month.key).length,
      analyses: inMonth.filter((activity) => activity.activityType === 'CLOTHING_ANALYSED').length,
    };
  });

  const distributionTypes: { type: ActivityType; dbType: PrismaActivityType }[] = [
    { type: 'Clothing reused', dbType: 'CLOTHING_REUSED' },
    { type: 'Clothing repaired', dbType: 'CLOTHING_REPAIRED' },
    { type: 'Clothing donated', dbType: 'CLOTHING_DONATED' },
    { type: 'Exchange completed', dbType: 'EXCHANGE_COMPLETED' },
    { type: 'Resale completed', dbType: 'RESALE_COMPLETED' },
    { type: 'Clothing upcycled', dbType: 'CLOTHING_UPCYCLED' },
    { type: 'Clothing recycled', dbType: 'CLOTHING_RECYCLED' },
  ];

  const distribution = distributionTypes
    .map((entry) => ({ type: entry.type, value: countOf(entry.dbType) }))
    .filter((entry) => entry.value > 0);

  const neverWorn = wardrobe.filter((item) => item._count.wearEvents === 0).length;
  const worn = wardrobe.length - neverWorn;

  const achievements: Achievement[] = ACHIEVEMENT_DEFS.map((definition) => {
    const progress = Math.min(countOf(definition.type), definition.target);
    return {
      id: definition.id,
      title: definition.title,
      description: definition.description,
      requirement: { activityType: definition.type as unknown as ActivityType, count: definition.target, label: definition.label },
      progress,
      target: definition.target,
      unlocked: progress >= definition.target,
      unlockedAt: null,
    };
  });

  return {
    reused,
    repaired,
    donated,
    exchanges,
    resales,
    upcycled,
    recycled,
    totalCircular: reused + repaired + donated + exchanges + resales + upcycled + recycled,
    // This is a count of garments that left the "unused" pool through a
    // completed circular action — not a weight or emissions figure.
    itemsSavedFromWaste: repaired + exchanges + donated + resales + upcycled,
    monthly,
    distribution,
    score: computeScore(activities),
    achievements,
    wardrobeUsage: [
      { label: 'Worn at least once', worn, never: neverWorn },
      { label: 'Repairs logged', worn: repairs.filter((r) => r.status === 'COMPLETED').length, never: repairs.filter((r) => r.status !== 'COMPLETED').length },
      { label: 'Donations logged', worn: donations.filter((d) => d.status === 'COMPLETED').length, never: donations.filter((d) => d.status !== 'COMPLETED').length },
    ],
  };
}

export async function listActivities(userId: string): Promise<SustainabilityActivity[]> {
  const rows = await prisma.sustainabilityActivity.findMany({
    where: { userId },
    orderBy: { activityDate: 'desc' },
    take: 200,
    include: { clothingItem: { select: { name: true } } },
  });
  return rows.map(serializeActivity);
}

export async function monthly(userId: string) {
  const rows = await prisma.sustainabilityActivity.findMany({
    where: { userId },
    select: { activityDate: true, activityType: true },
    orderBy: { activityDate: 'asc' },
  });

  const months = lastMonths(12);
  return months.map((month) => ({
    month: month.label,
    total: rows.filter((row) => monthKey(row.activityDate) === month.key).length,
  }));
}

export async function activityBreakdown(userId: string) {
  const rows = await prisma.sustainabilityActivity.groupBy({
    by: ['activityType'],
    where: { userId },
    _count: { _all: true },
  });
  return rows.map((row) => ({ activityType: row.activityType, count: row._count._all }));
}

export async function score(userId: string) {
  const [activities, snapshotCount] = await Promise.all([
    prisma.sustainabilityActivity.findMany({
      where: { userId },
      select: { activityType: true },
    }),
    prisma.sustainabilityScoreSnapshot.count({ where: { userId } }),
  ]);

  return {
    ...computeScore(activities),
    calculationVersion: SCORE_CALCULATION_VERSION,
    rules: SCORE_RULES.map((rule) => ({
      activityType: rule.apiType,
      points: rule.points,
      cap: rule.cap,
      detail: rule.detail,
    })),
    snapshotCount,
  };
}

/** Manual logging of an offline circular action (e.g. a repair done at home). */
export async function logManualActivity(
  userId: string,
  input: { type: ActivityType; itemName?: string; itemId?: string | null; details?: string },
) {
  const map: Record<string, PrismaActivityType> = {
    'Clothing reused': 'CLOTHING_REUSED',
    'Clothing repaired': 'CLOTHING_REPAIRED',
    'Clothing donated': 'CLOTHING_DONATED',
    'Exchange completed': 'EXCHANGE_COMPLETED',
    'Resale completed': 'RESALE_COMPLETED',
    'Clothing upcycled': 'CLOTHING_UPCYCLED',
    'Clothing recycled': 'CLOTHING_RECYCLED',
  };
  const activityType = map[input.type];
  if (!activityType) {
    throw new Error('That activity type cannot be logged manually.');
  }

  if (input.itemId) {
    const item = await prisma.clothingItem.findFirst({
      where: { id: input.itemId, userId },
      select: { id: true, name: true },
    });
    if (!item) throw new Error('That item is not in your wardrobe.');
  }

  const row = await prisma.sustainabilityActivity.create({
    data: {
      userId,
      activityType,
      description:
        input.details?.trim() ||
        `${input.type}${input.itemName ? ` — ${input.itemName}` : ''} recorded manually.`,
      clothingItemId: input.itemId ?? null,
      dedupeKey: `manual:${userId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
      metadata: { manual: true },
    },
    include: { clothingItem: { select: { name: true } } },
  });

  return serializeActivity(row);
}

/** Writes a historical score snapshot (reporting only; the live score is recomputed). */
export async function snapshotScore(userId: string) {
  const activities = await prisma.sustainabilityActivity.findMany({
    where: { userId },
    select: { activityType: true },
  });
  const { score: value } = computeScore(activities);
  return prisma.sustainabilityScoreSnapshot.create({
    data: { userId, score: value, calculationVersion: SCORE_CALCULATION_VERSION },
  });
}
