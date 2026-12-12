import { describe, expect, it } from 'vitest';
import { progressBetweenLevels } from '@/lib/score-progress';
import { ACTIVITY_COLORS, activityColor } from '@/components/sustainability/ChartCard';

/**
 * Two defects reported from the sustainability page.
 *
 * 1. "Score progress" measured its fill from zero while labelling the ends Sprout → Cultivator, so
 *    57 points drew 63% of a bar that should have been 34%.
 * 2. "Activity by type" coloured slices by their position in the filtered list, so a type changed
 *    colour depending on which other types an account had.
 */
const sprout = { threshold: 40 };
const cultivator = { threshold: 90 };

describe('score progress between levels', () => {
  it('measures the gap between the current and next threshold', () => {
    expect(progressBetweenLevels(57, sprout, cultivator)).toBe(34); // (57-40)/(90-40)
  });

  it('is 0 at the start of a level and 100 at the next', () => {
    expect(progressBetweenLevels(40, sprout, cultivator)).toBe(0);
    expect(progressBetweenLevels(90, sprout, cultivator)).toBe(100);
  });

  it('clamps rather than drawing outside the bar', () => {
    expect(progressBetweenLevels(30, sprout, cultivator)).toBe(0);
    expect(progressBetweenLevels(140, sprout, cultivator)).toBe(100);
  });

  it('is full at the top level', () => {
    expect(progressBetweenLevels(228, { threshold: 200 }, null)).toBe(100);
  });

  it('never divides by a zero-width level', () => {
    expect(progressBetweenLevels(5, { threshold: 5 }, { threshold: 5 })).toBe(100);
  });
});

describe('activity colours', () => {
  it('gives each type its own fixed colour', () => {
    expect(activityColor('Clothing reused')).not.toBe(activityColor('Clothing repaired'));
    expect(activityColor('Clothing donated')).toBe(ACTIVITY_COLORS['Clothing donated']);
  });

  it('does not depend on position, so a type keeps its colour alone or with others', () => {
    expect(activityColor('Clothing repaired')).toBe(activityColor('Clothing repaired', 0));
    expect(activityColor('Clothing repaired')).toBe(activityColor('Clothing repaired', 5));
  });

  it('falls back for a type it does not know', () => {
    expect(activityColor('Something new', 0)).toBeTruthy();
  });
});
