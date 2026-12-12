/**
 * How far a score has moved *between two levels*.
 *
 * The sustainability page draws a bar whose ends are labelled with the current level and the next
 * one, so the fill has to be measured across that gap. Using `score / nextThreshold` instead —
 * progress from zero — reads as a much larger number: 57 points with tiers Sprout (40) and
 * Cultivator (90) is 34% of the way, not 63%.
 */
export function progressBetweenLevels(
  score: number,
  level: { threshold: number },
  next?: { threshold: number } | null,
): number {
  if (!next) return 100;
  const span = next.threshold - level.threshold;
  if (span <= 0) return 100;
  const fraction = (score - level.threshold) / span;
  return Math.min(100, Math.max(0, Math.round(fraction * 100)));
}
