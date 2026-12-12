/**
 * Rule-based sustainability score.
 *
 * The score is an *application activity metric* — a transparent tally of the
 * circular actions the user has recorded inside ReWear. It is deliberately not
 * an environmental measurement, and the UI states this next to every number.
 * The weights below are documented in the product so a user can always see
 * exactly how a point was earned.
 */
import {
  ACTIVITY_TYPES,
  CIRCULAR_ACTIVITY_TYPES,
  type Achievement,
  type ActivityType,
  type SustainabilityActivity,
  type SustainabilityScore,
} from '@/types';
import { lastMonths, monthKey } from '@/lib/utils';

export const SCORE_RULES: { type: ActivityType; points: number; cap: number; detail: string }[] = [
  { type: 'Clothing repaired', points: 12, cap: 48, detail: '12 points per repair, capped at 48' },
  { type: 'Exchange completed', points: 15, cap: 45, detail: '15 points per completed exchange, capped at 45' },
  { type: 'Clothing donated', points: 10, cap: 30, detail: '10 points per donation, capped at 30' },
  { type: 'Clothing upcycled', points: 14, cap: 28, detail: '14 points per upcycling project, capped at 28' },
  { type: 'Resale completed', points: 8, cap: 24, detail: '8 points per completed resale, capped at 24' },
  { type: 'Clothing recycled', points: 6, cap: 18, detail: '6 points per item recycled, capped at 18' },
  { type: 'Clothing reused', points: 2, cap: 20, detail: '2 points per logged re-wear, capped at 20' },
  { type: 'Outfit saved', points: 2, cap: 10, detail: '2 points per saved outfit, capped at 10' },
  { type: 'Clothing analysed', points: 1, cap: 5, detail: '1 point per analysis, capped at 5' },
];

export const SCORE_LEVELS = [
  { name: 'Seedling', threshold: 0 },
  { name: 'Sprout', threshold: 40 },
  { name: 'Cultivator', threshold: 90 },
  { name: 'Steward', threshold: 150 },
  { name: 'Guardian', threshold: 200 },
];

export const SCORE_MAX = SCORE_RULES.reduce((sum, rule) => sum + rule.cap, 0);

export function computeScore(activities: SustainabilityActivity[]): SustainabilityScore {
  const counts = activities.reduce<Record<string, number>>((acc, activity) => {
    acc[activity.type] = (acc[activity.type] ?? 0) + 1;
    return acc;
  }, {});

  const breakdown = SCORE_RULES.map((rule) => {
    const count = counts[rule.type] ?? 0;
    const raw = count * rule.points;
    return {
      label: rule.type,
      points: Math.min(raw, rule.cap),
      detail: `${count} logged × ${rule.points} pts — ${rule.detail}`,
    };
  });

  const score = breakdown.reduce((sum, row) => sum + row.points, 0);
  const currentIndex = SCORE_LEVELS.reduce(
    (index, level, i) => (score >= level.threshold ? i : index),
    0,
  );
  const next = SCORE_LEVELS[currentIndex + 1];

  return {
    score,
    maxScore: SCORE_MAX,
    level: {
      name: SCORE_LEVELS[currentIndex].name,
      threshold: SCORE_LEVELS[currentIndex].threshold,
      index: currentIndex,
      next: next ? { name: next.name, threshold: next.threshold } : null,
    },
    breakdown: breakdown.filter((row) => row.points > 0 || row.label === 'Clothing repaired'),
    disclaimer:
      'This score counts circular actions you have logged in ReWear using fixed, published weights. It is an application engagement metric, not a certified environmental measurement.',
  };
}

export function computeAchievements(
  activities: SustainabilityActivity[],
  extra: { outfitCount: number; wardrobeSize: number },
): Achievement[] {
  const countOf = (type: ActivityType) => activities.filter((a) => a.type === type).length;
  const circularCount = activities.filter((a) => CIRCULAR_ACTIVITY_TYPES.includes(a.type)).length;
  const firstDate = (type: ActivityType) =>
    activities.filter((a) => a.type === type).sort((a, b) => a.date.localeCompare(b.date))[0]?.date ?? null;

  const defs: Omit<Achievement, 'progress' | 'unlocked' | 'unlockedAt'>[] = [
    {
      id: 'first-analysis',
      title: 'First Clothing Analysis',
      description: 'Run your first lifecycle analysis on a garment.',
      requirement: { activityType: 'Clothing analysed', count: 1, label: 'analysis logged' },
      target: 1,
    },
    {
      id: 'first-repair',
      title: 'First Repair',
      description: 'Repair a garment instead of replacing it.',
      requirement: { activityType: 'Clothing repaired', count: 1, label: 'repair completed' },
      target: 1,
    },
    {
      id: 'first-exchange',
      title: 'First Successful Exchange',
      description: 'Complete a circular exchange with another member.',
      requirement: { activityType: 'Exchange completed', count: 1, label: 'exchange completed' },
      target: 1,
    },
    {
      id: 'first-donation',
      title: 'First Donation',
      description: 'Pass a garment on to someone who will wear it.',
      requirement: { activityType: 'Clothing donated', count: 1, label: 'donation completed' },
      target: 1,
    },
    {
      id: 'reuse-milestone',
      title: 'Wardrobe Reuse Milestone',
      description: 'Log five re-wear events — five times you kept wearing instead of buying.',
      requirement: { activityType: 'Clothing reused', count: 5, label: 're-wear events' },
      target: 5,
    },
    {
      id: 'outfit-collector',
      title: 'Outfit Collector',
      description: 'Save three outfits built from clothes you already own.',
      requirement: { activityType: 'Outfit saved', count: 3, label: 'outfits saved' },
      target: 3,
    },
    {
      id: 'circular-ten',
      title: 'Ten Circular Actions',
      description: 'Record ten circular actions of any kind.',
      requirement: { activityType: 'Clothing reused', count: 10, label: 'circular actions' },
      target: 10,
    },
  ];

  return defs.map((def) => {
    const progress =
      def.id === 'outfit-collector'
        ? extra.outfitCount
        : def.id === 'circular-ten'
          ? circularCount
          : countOf(def.requirement.activityType as ActivityType);
    const unlocked = progress >= def.target;
    return {
      ...def,
      progress: Math.min(progress, def.target),
      unlocked,
      unlockedAt: unlocked && def.requirement.activityType ? firstDate(def.requirement.activityType) : null,
    };
  });
}

export function buildMonthlySeries(activities: SustainabilityActivity[], months = 6) {
  const buckets = lastMonths(months);
  return buckets.map((bucket) => {
    const inMonth = activities.filter((activity) => monthKey(activity.date) === bucket.key);
    return {
      month: bucket.label,
      circular: inMonth.filter((a) => CIRCULAR_ACTIVITY_TYPES.includes(a.type)).length,
      outfits: inMonth.filter((a) => a.type === 'Outfit saved').length,
      analyses: inMonth.filter((a) => a.type === 'Clothing analysed').length,
    };
  });
}

export function buildDistribution(activities: SustainabilityActivity[]) {
  const circular = activities.filter((a) => CIRCULAR_ACTIVITY_TYPES.includes(a.type));
  return ACTIVITY_TYPES.filter((type) => circular.some((a) => a.type === type)).map((type) => ({
    type,
    value: circular.filter((a) => a.type === type).length,
  }));
}
