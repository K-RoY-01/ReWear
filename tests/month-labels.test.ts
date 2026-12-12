import { describe, expect, it } from 'vitest';
import { lastMonths, monthKey } from '@/lib/utils';

/**
 * Regression: the sustainability charts labelled months "Dec 26", which a user read as
 * "26 December". A chart label has to survive being the only text on screen, so the year is written
 * in full — and demo mode must match what the API returns.
 */
describe('month labels', () => {
  it('writes the full year so a label cannot be read as a day of the month', () => {
    const months = lastMonths(6);
    expect(months).toHaveLength(6);
    for (const month of months) {
      expect(month.label).toMatch(/^[A-Z][a-z]{2} \d{4}$/); // e.g. "Dec 2026"
    }
  });

  it('ends with the current month, oldest first', () => {
    const months = lastMonths(3);
    const now = new Date();
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    expect(months[months.length - 1].key).toBe(current);
    expect(months.map((m) => m.key)).toEqual([...months.map((m) => m.key)].sort());
  });

  /*
   * Months are a local question: an action logged at 00:30 on 1 February belongs to February, even
   * though UTC still says 31 January. The dates below are built from LOCAL parts on purpose — a raw
   * UTC string like '2026-01-31T23:00:00.000Z' is February in Dhaka (+06:00) and January in London,
   * so asserting on one would pass on a CI box in UTC and fail on a developer's machine.
   */
  it('keys an activity date to the month it falls in locally', () => {
    expect(monthKey(new Date(2026, 11, 9, 10, 0).toISOString())).toBe('2026-12');
    expect(monthKey(new Date(2026, 0, 31, 23, 0).toISOString())).toBe('2026-01');
  });

  it('counts a just-after-midnight action in the new month, not in the previous one', () => {
    const afterMidnight = new Date(2026, 1, 1, 0, 30); // 00:30 local, 1 February
    expect(monthKey(afterMidnight.toISOString())).toBe('2026-02');
  });
});
