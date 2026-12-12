import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The API is told to include the selected garment and now enforces it — but a browser tab can easily
 * be newer than the server build behind it. This guard makes the promise hold on the client as well:
 * an outfit that leaves out every selected item is never shown, whatever came back over the wire.
 */
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: false, apiBaseUrl: 'http://api.test' } };
});

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return {
    ...actual,
    apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  };
});

import { apiClient } from '@/lib/api-client';
import { outfitService } from '@/services/outfit.service';
import type { ClothingItem, OutfitPreferences } from '@/types';

const wardrobe = [
  { id: 'top-1', name: 'Blue shirt', category: 'Shirts', colorFamily: 'Blue', style: ['Casual'], condition: 'Good', wearCount: 2 },
  { id: 'bottom-1', name: 'Navy trousers', category: 'Trousers', colorFamily: 'Blue', style: ['Casual'], condition: 'Good', wearCount: 4 },
  { id: 'shoe-1', name: 'White sneakers', category: 'Shoes', colorFamily: 'White', style: ['Casual'], condition: 'Good', wearCount: 1 },
  { id: 'bag-1', name: 'Canvas tote', category: 'Bags', colorFamily: 'Neutral', style: ['Casual'], condition: 'Good', wearCount: 0 },
] as unknown as ClothingItem[];

const preferences = {
  occasion: 'Casual',
  style: 'Minimal',
  weather: 'Hot',
  colorPreference: 'Neutral',
  comfortPriority: true,
  useUnderusedItems: false,
  avoidColors: [],
  itemIds: ['bag-1'],
  notes: '',
} as OutfitPreferences;

const serverOutfit = {
  id: 'rec_1',
  name: 'Server look',
  itemIds: ['top-1', 'bottom-1'],
  occasion: 'Casual',
  style: 'Minimal',
  description: 'A look that ignored the choice.',
  stylingTips: [],
  sustainabilityReason: 'Built from your wardrobe.',
};

describe('outfit client guard', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockResolvedValue(wardrobe as never);
  });

  it('replaces outfits that omit every selected item', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      outfits: [serverOutfit],
      rejectedItemIds: [],
      source: 'backend',
    } as never);

    const result = await outfitService.recommend(preferences);

    expect(result.outfits.length).toBeGreaterThan(0);
    for (const outfit of result.outfits) {
      expect(outfit.itemIds).toContain('bag-1');
    }
    expect(result.engine).toMatch(/anchored/i);
  });

  it('keeps the server outfits when the selection is included', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      outfits: [{ ...serverOutfit, itemIds: ['top-1', 'bag-1'] }],
      rejectedItemIds: [],
      source: 'backend',
    } as never);

    const result = await outfitService.recommend(preferences);
    expect(result.outfits).toHaveLength(1);
    expect(result.engine).toBeUndefined();
  });
});
