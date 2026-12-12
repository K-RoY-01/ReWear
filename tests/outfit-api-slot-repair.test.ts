import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The screenshot that started this: the outfit panel showed a jacket and TWO pairs of trousers, both
 * of them real wardrobe items, so every ownership check passed. Only categories were never checked.
 *
 * This file covers the path a live model takes — API mode, no demo heuristics — because the browser
 * cannot control what the model returns. The response is repaired rather than rejected: the second
 * bottom half is dropped and the usable look is kept, and a garment the user picked by hand is never
 * the one dropped when it would otherwise win its slot.
 */
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: false, apiBaseUrl: 'http://api.test' } };
});

const wardrobe = [
  { id: 'jacket', name: 'Multicolour embroidery jacket', category: 'Jackets', colorFamily: 'Black', style: ['Casual'], condition: 'Good', wearCount: 30 },
  { id: 'maroon', name: 'Maroon pair of trousers', category: 'Trousers', colorFamily: 'Red', style: ['Casual'], condition: 'Excellent', wearCount: 17 },
  { id: 'black', name: 'Black straight trousers', category: 'Trousers', colorFamily: 'Black', style: ['Minimal'], condition: 'Good', wearCount: 31 },
  { id: 'shoes', name: 'White sneakers', category: 'Shoes', colorFamily: 'White', style: ['Casual'], condition: 'Good', wearCount: 8 },
].map((entry) => ({
  ...entry,
  ownerId: 'u1',
  color: entry.colorFamily,
  pattern: 'Solid',
  material: 'Cotton',
  imageUrl: `/uploads/${entry.id}.jpg`,
  lifeCycleStatus: 'In wardrobe',
  addedAt: new Date().toISOString(),
}));

const modelOutfit = (itemIds: string[]) => ({
  id: 'rec-model-1',
  name: 'Model proposal',
  itemIds,
  occasion: 'Casual' as const,
  style: 'Minimal' as const,
  description: 'Two bottoms, as the model saw fit.',
  stylingTips: [],
  sustainabilityReason: 'No purchase needed.',
});

const post = vi.fn();
const get = vi.fn();

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
    delete: vi.fn(),
  },
  resolveAssetUrl: (value: unknown) => value,
}));

import { outfitService } from '@/services/outfit.service';
import type { OutfitPreferences } from '@/types';

function preferences(patch: Partial<OutfitPreferences> = {}): OutfitPreferences {
  return {
    occasion: 'Casual',
    style: 'Minimal',
    weather: 'Mild',
    colorPreference: 'No Preference',
    comfortPriority: false,
    useUnderusedItems: false,
    avoidColors: [],
    itemIds: [],
    extraItems: [],
    ...patch,
  } as OutfitPreferences;
}

describe('repairing a model response that repeats a body slot', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    post.mockReset();
    get.mockReset();
    get.mockResolvedValue(wardrobe);
  });

  it('drops the second pair of trousers instead of showing both', async () => {
    post.mockResolvedValue({ outfits: [modelOutfit(['jacket', 'maroon', 'black'])], rejectedItemIds: [], source: 'backend' });

    const { outfits } = await outfitService.recommend(preferences());

    expect(outfits).toHaveLength(1);
    expect(outfits[0].itemIds).toEqual(['jacket', 'maroon']);
  });

  it('keeps the look when the repair still leaves a wearable outfit', async () => {
    post.mockResolvedValue({ outfits: [modelOutfit(['maroon', 'black', 'shoes'])], rejectedItemIds: [], source: 'backend' });

    const { outfits } = await outfitService.recommend(preferences());

    expect(outfits).toHaveLength(1);
    expect(outfits[0].itemIds).toContain('shoes');
    expect(outfits[0].itemIds.filter((id) => id === 'maroon' || id === 'black')).toHaveLength(1);
  });

  it('lets the hand-picked garment win its slot over the model’s first choice', async () => {
    post.mockResolvedValue({ outfits: [modelOutfit(['jacket', 'maroon', 'black'])], rejectedItemIds: [], source: 'backend' });

    const { outfits } = await outfitService.recommend(preferences({ itemIds: ['black'] }));

    expect(outfits[0].itemIds).toContain('black');
    expect(outfits[0].itemIds).not.toContain('maroon');
  });

  it('drops an outfit that cannot survive the repair', async () => {
    post.mockResolvedValue({ outfits: [modelOutfit(['maroon', 'black'])], rejectedItemIds: [], source: 'backend' });

    const { outfits } = await outfitService.recommend(preferences());

    // One bottom left is not an outfit — better nothing than a pair of trousers on its own.
    expect(outfits).toHaveLength(0);
  });
});
