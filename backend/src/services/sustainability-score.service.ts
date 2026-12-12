/**
 * Deterministic sustainability score.
 *
 * This is an APPLICATION ACTIVITY SCORE — a transparent tally of the circular
 * actions a user has completed inside ReWear. It is not an environmental
 * measurement, not a certification, and not comparable between users. The
 * formula lives here and in the UI's method tab; identical activity ledgers
 * always produce identical scores.
 *
 * Duplicate protection is structural rather than statistical: each activity row
 * carries a unique `dedupeKey`, so one business event = one ledger row = one
 * score contribution.
 */
import type { ActivityType as PrismaActivityType } from '@prisma/client';
import type { ActivityType, SustainabilityScore } from '../types/api';

export const SCORE_CALCULATION_VERSION = '1.0.0';

export interface ScoreRule {
  type: PrismaActivityType;
  apiType: ActivityType;
  points: number;
  cap: number;
  detail: string;
}

export const SCORE_RULES: ScoreRule[] = [
  {
    type: 'CLOTHING_REPAIRED',
    apiType: 'Clothing repaired',
    points: 12,
    cap: 48,
    detail: '12 points per completed repair, capped at 48',
  },
  {
    type: 'EXCHANGE_COMPLETED',
    apiType: 'Exchange completed',
    points: 15,
    cap: 45,
    detail: '15 points per completed exchange, capped at 45',
  },
  {
    type: 'CLOTHING_DONATED',
    apiType: 'Clothing donated',
    points: 10,
    cap: 30,
    detail: '10 points per completed donation, capped at 30',
  },
  {
    type: 'CLOTHING_UPCYCLED',
    apiType: 'Clothing upcycled',
    points: 14,
    cap: 28,
    detail: '14 points per upcycling project, capped at 28',
  },
  {
    type: 'RESALE_COMPLETED',
    apiType: 'Resale completed',
    points: 8,
    cap: 24,
    detail: '8 points per completed resale, capped at 24',
  },
  {
    type: 'CLOTHING_RECYCLED',
    apiType: 'Clothing recycled',
    points: 6,
    cap: 18,
    detail: '6 points per item recycled, capped at 18',
  },
  {
    type: 'CLOTHING_REUSED',
    apiType: 'Clothing reused',
    points: 2,
    cap: 20,
    detail: '2 points per logged re-wear, capped at 20',
  },
  {
    type: 'OUTFIT_SAVED',
    apiType: 'Outfit saved',
    points: 2,
    cap: 10,
    detail: '2 points per saved outfit, capped at 10',
  },
  {
    type: 'CLOTHING_ANALYSED',
    apiType: 'Clothing analysed',
    points: 1,
    cap: 5,
    detail: '1 point per recorded analysis, capped at 5',
  },
];

export const SCORE_LEVELS = [
  { name: 'Seedling', threshold: 0 },
  { name: 'Sprout', threshold: 40 },
  { name: 'Cultivator', threshold: 90 },
  { name: 'Steward', threshold: 150 },
  { name: 'Guardian', threshold: 200 },
];

export const SCORE_MAX = SCORE_RULES.reduce((total, rule) => total + rule.cap, 0);

export const SCORE_DISCLAIMER =
  'This is an application activity score based on actions you completed in ReWear. It is not an official sustainability rating, and it does not measure carbon, water or waste.';

const emptyCounts = () => {
  const counts: Record<string, number> = {};
  for (const rule of SCORE_RULES) counts[rule.type] = 0;
  return counts;
};

export function computeScore(activities: { activityType: PrismaActivityType }[]): SustainabilityScore {
  const counts = emptyCounts();
  for (const activity of activities) {
    counts[activity.activityType] = (counts[activity.activityType] ?? 0) + 1;
  }

  const breakdown = SCORE_RULES.map((rule) => {
    const count = counts[rule.type] ?? 0;
    return {
      label: rule.apiType,
      points: Math.min(count * rule.points, rule.cap),
      detail: `${count} logged × ${rule.points} pts — ${rule.detail}`,
    };
  });

  const score = breakdown.reduce((total, row) => total + row.points, 0);

  const currentIndex = SCORE_LEVELS.reduce(
    (index, level, i) => (score >= level.threshold ? i : index),
    0,
  );
  const currentLevel = SCORE_LEVELS[currentIndex] ?? SCORE_LEVELS[0]!;
  const nextLevel = SCORE_LEVELS[currentIndex + 1];

  return {
    score,
    maxScore: SCORE_MAX,
    level: {
      name: currentLevel.name,
      threshold: currentLevel.threshold,
      index: currentIndex,
      next: nextLevel ? { name: nextLevel.name, threshold: nextLevel.threshold } : null,
    },
    breakdown,
    disclaimer: SCORE_DISCLAIMER,
  };
}
