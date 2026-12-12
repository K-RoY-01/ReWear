import { describe, expect, it } from 'vitest';
import { lifeCycleStatusForTransaction } from '@/services/transaction.service';

/**
 * Regression: completing an exchange left the garment looking available in the wardrobe. The link
 * between a listing and its wardrobe item is what makes the update possible, and the mapping below
 * is what the update applies.
 */
describe('wardrobe status after a completed transaction', () => {
  it('marks an exchange as Exchanged', () => {
    expect(lifeCycleStatusForTransaction('Exchange')).toBe('Exchanged');
  });

  it('marks a donation as Donated and a resale as Resold', () => {
    expect(lifeCycleStatusForTransaction('Donation')).toBe('Donated');
    expect(lifeCycleStatusForTransaction('Resale Interest')).toBe('Resold');
  });

  it('returns a repaired item to the wardrobe', () => {
    expect(lifeCycleStatusForTransaction('Repair Service')).toBe('In wardrobe');
  });
});
