import { describe, expect, it } from 'vitest';
import {
  RARELY_WORN_THRESHOLD,
  applyQuickFilter,
  countAnalysed,
  countRarelyWorn,
  matchesQuickFilter,
} from '@/lib/wardrobe-quick-filters';

/**
 * The "11 analysed" and "2 rarely worn" badges were plain labels. They are now filters, and these
 * tests pin the rule the badge counts to the rule the list applies — otherwise the badge can promise
 * a number the grid never shows.
 */
const items = [
  { wearCount: 0, analysis: { confidence: {} } },
  { wearCount: 2, analysis: null },
  { wearCount: 3, analysis: { confidence: {} } },
  { wearCount: 12, analysis: null },
] as never[];

describe('wardrobe quick filters', () => {
  it('shows everything when no badge is active', () => {
    expect(applyQuickFilter(items, null)).toHaveLength(4);
    expect(matchesQuickFilter(items[0], null)).toBe(true);
  });

  it('selects only analysed items', () => {
    expect(applyQuickFilter(items, 'analysed')).toHaveLength(2);
  });

  it('treats three wears as rarely worn and four as not', () => {
    expect(RARELY_WORN_THRESHOLD).toBe(3);
    expect(matchesQuickFilter({ wearCount: 3, analysis: null } as never, 'rarely-worn')).toBe(true);
    expect(matchesQuickFilter({ wearCount: 4, analysis: null } as never, 'rarely-worn')).toBe(false);
    expect(applyQuickFilter(items, 'rarely-worn')).toHaveLength(3);
  });

  it('counts what the filter would show', () => {
    expect(countAnalysed(items)).toBe(applyQuickFilter(items, 'analysed').length);
    expect(countRarelyWorn(items)).toBe(applyQuickFilter(items, 'rarely-worn').length);
  });
});
