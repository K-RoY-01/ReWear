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

  it('keys an activity date to its own month', () => {
    expect(monthKey('2026-12-09T10:00:00.000Z')).toBe('2026-12');
    expect(monthKey('2026-01-31T23:00:00.000Z')).toBe('2026-01');
  });
});
