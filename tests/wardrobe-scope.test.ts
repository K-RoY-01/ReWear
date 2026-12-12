import { describe, expect, it } from 'vitest';
import {
  CURRENT_LIFE_CYCLE_STATUSES,
  DEPARTED_LIFE_CYCLE_STATUSES,
  LIFE_CYCLE_STATUSES,
  hasDeparted,
} from '@/types';

/**
 * Regression: a garment given away through an exchange stayed in the active wardrobe list with only
 * a small "Exchanged" label, so a completed exchange looked like nothing had happened. Departed
 * garments now live under "Past items".
 */
describe('wardrobe scope', () => {
  it('treats exchanged, donated, resold and recycled as departed', () => {
    for (const status of ['Exchanged', 'Donated', 'Resold', 'Recycled'] as const) {
      expect(hasDeparted(status)).toBe(true);
      expect(DEPARTED_LIFE_CYCLE_STATUSES).toContain(status);
    }
  });

  it('keeps items you still own in the current wardrobe', () => {
    for (const status of ['In wardrobe', 'Needs repair', 'Listed'] as const) {
      expect(hasDeparted(status)).toBe(false);
      expect(CURRENT_LIFE_CYCLE_STATUSES).toContain(status);
    }
  });

  it('splits every status exactly once between the two lists', () => {
    expect([...CURRENT_LIFE_CYCLE_STATUSES, ...DEPARTED_LIFE_CYCLE_STATUSES].sort()).toEqual(
      [...LIFE_CYCLE_STATUSES].sort(),
    );
  });
});
