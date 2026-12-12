import { describe, expect, it } from 'vitest';
import { runDemoOutfitRecommendations } from '@/mocks/heuristics';
import type { ClothingItem, OutfitPreferences } from '@/types';

/**
 * Regression: picking a garment in the Outfit Recommender had no effect on the result.
 *
 * The selection replaced the wardrobe as the pool, so one picked item produced no outfit at all, and
 * two picked items constrained every outfit to those two. Now a selection is a requirement: every
 * outfit contains one of the chosen garments, and the rest of the wardrobe fills the other slots.
 */
function item(id: string, name: string, category: string, colorFamily = 'Blue'): ClothingItem {
  return {
    id,
    ownerId: 'user-1',
    name,
    category,
    color: colorFamily,
    colorFamily,
    pattern: 'Solid',
    style: ['Casual'],
    condition: 'Good',
    imageUrl: `/uploads/${id}.jpg`,
    wearCount: 2,
    lifeCycleStatus: 'In wardrobe',
    addedAt: new Date().toISOString(),
  } as unknown as ClothingItem;
}

const wardrobe = [
  item('top-1', 'Blue shirt', 'Shirts'),
  item('top-2', 'White tee', 'Tops', 'White'),
  item('bottom-1', 'Navy trousers', 'Trousers'),
  item('shoe-1', 'White sneakers', 'Shoes', 'White'),
  item('bag-1', 'Canvas tote', 'Bags', 'Neutral'),
];

const prefs: OutfitPreferences = {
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

describe('outfit recommendations honour the selection', () => {
  it('builds outfits around a single selected item', () => {
    const { outfits } = runDemoOutfitRecommendations(wardrobe, prefs);
    expect(outfits.length).toBeGreaterThan(0);
    for (const outfit of outfits) {
      expect(outfit.itemIds).toContain('bag-1');
    }
  });

  it('still produces more than the selected items alone', () => {
    const { outfits } = runDemoOutfitRecommendations(wardrobe, prefs);
    expect(outfits[0].itemIds.length).toBeGreaterThan(1);
  });

  it('includes one of two selected items in each outfit', () => {
    const { outfits } = runDemoOutfitRecommendations(wardrobe, {
      ...prefs,
      itemIds: ['bag-1', 'bottom-1'],
    } as OutfitPreferences);
    expect(outfits.length).toBeGreaterThan(0);
    for (const outfit of outfits) {
      const hasOne = outfit.itemIds.includes('bag-1') || outfit.itemIds.includes('bottom-1');
      expect(hasOne).toBe(true);
    }
  });

  it('behaves as before when nothing is selected', () => {
    const { outfits } = runDemoOutfitRecommendations(wardrobe, {
      ...prefs,
      itemIds: [],
    } as OutfitPreferences);
    expect(outfits.length).toBeGreaterThan(0);
  });

  it('never builds an outfit from a garment that has left the wardrobe', () => {
    const withSold = [
      ...wardrobe,
      { ...item('sold-1', 'Sold raincoat', 'Jackets'), lifeCycleStatus: 'Resold' as const },
    ];
    const { outfits } = runDemoOutfitRecommendations(withSold, {
      ...prefs,
      itemIds: [],
    } as OutfitPreferences);
    expect(outfits.length).toBeGreaterThan(0);
    for (const outfit of outfits) {
      expect(outfit.itemIds).not.toContain('sold-1');
    }
  });

  it('rejects a selection that is no longer wearable', () => {
    const { outfits, rejectedItemIds } = runDemoOutfitRecommendations(
      wardrobe.map((entry) =>
        entry.id === 'bag-1' ? { ...entry, lifeCycleStatus: 'Exchanged' as const } : entry,
      ),
      prefs,
    );
    expect(rejectedItemIds).toContain('bag-1');
    expect(outfits.every((outfit) => !outfit.itemIds.includes('bag-1'))).toBe(true);
  });
});
