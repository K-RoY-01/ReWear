import { describe, expect, it } from 'vitest';
import { cumulativeSeries, monthlyTotal } from '@/lib/sustainability-series';

/**
 * "Progress over time" is a running total of everything the page counts as activity. It used to add
 * circular actions and analyses but skip saved outfits, while the bar chart directly above drew
 * outfits as its own series — so the line could never be reconciled with the bars.
 */
const monthly = [
  { month: 'Jul 2026', circular: 0, outfits: 0, analyses: 0 },
  { month: 'Aug 2026', circular: 0, outfits: 0, analyses: 0 },
  { month: 'Sep 2026', circular: 6, outfits: 0, analyses: 0 },
  { month: 'Oct 2026', circular: 9, outfits: 2, analyses: 1 },
  { month: 'Nov 2026', circular: 7, outfits: 1, analyses: 0 },
  { month: 'Dec 2026', circular: 3, outfits: 0, analyses: 0 },
];

describe('cumulative activity', () => {
  it('counts circular actions, saved outfits and analyses', () => {
    expect(monthlyTotal(monthly[3])).toBe(12); // 9 circular + 2 outfits + 1 analysis
  });

  it('adds every earlier month, oldest first', () => {
    expect(cumulativeSeries(monthly).map((point) => point.total)).toEqual([0, 0, 6, 18, 26, 29]);
  });

  it('ends at the grand total of the window', () => {
    const last = cumulativeSeries(monthly).at(-1)!;
    expect(last.total).toBe(monthly.reduce((sum, row) => sum + monthlyTotal(row), 0));
  });

  it('never decreases, so the line can be read as a running total', () => {
    const totals = cumulativeSeries(monthly).map((point) => point.total);
    for (let i = 1; i < totals.length; i += 1) expect(totals[i]).toBeGreaterThanOrEqual(totals[i - 1]);
  });

  it('handles an empty window', () => {
    expect(cumulativeSeries([])).toEqual([]);
  });
});
