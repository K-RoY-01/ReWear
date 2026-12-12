import { beforeEach, describe, expect, it, vi } from 'vitest';

// Demo mode: the recommender is exercised against the in-browser wardrobe, no server needed.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});

import { readDb, writeDb } from '@/services/demo/db';
import { currentUserId, writeSession } from '@/services/session';
import { outfitService } from '@/services/outfit.service';
import { PENDING_ITEM_PREFIX, type ClothingItem, type OutfitCandidate, type OutfitPreferences } from '@/types';

/**
 * Analysing a garment that has never been in the wardrobe is the interesting case: the whole point of
 * the analyzer is "should I keep this?", and the useful answer is "here is what it would go with".
 *
 * The garment therefore joins one recommendation as a `pending:` item. The rules that keep that
 * honest, and that this file pins:
 *
 *  - it takes part like any other piece, and every outfit contains it when it is selected;
 *  - it is never in the pool unless it was explicitly sent;
 *  - it cannot be saved into a saved outfit — that would store a look pointing at nothing;
 *  - asking for a `pending:` id that was not sent is refused rather than silently ignored.
 */
function item(id: string, name: string, category: ClothingItem['category']): ClothingItem {
  return {
    id,
    ownerId: currentUserId(),
    name,
    category,
    color: 'Navy',
    colorFamily: 'Blue',
    pattern: 'Solid',
    style: ['Casual'],
    material: 'Cotton',
    condition: 'Good',
    imageUrl: `/uploads/${id}.jpg`,
    wearCount: 2,
    lifeCycleStatus: 'In wardrobe',
    addedAt: new Date().toISOString(),
  } as unknown as ClothingItem;
}

const CANDIDATE: OutfitCandidate = {
  id: `${PENDING_ITEM_PREFIX}analysis-1`,
  name: 'Unworn linen shirt',
  category: 'Shirts',
  colorFamily: 'White',
  style: ['Casual'],
  condition: 'Excellent',
  imageUrl: '/uploads/analysis-1.jpg',
  origin: 'analysis',
};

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

describe('styling a garment that is not in the wardrobe', () => {
  let me = '';

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    me = readDb((db) => db.users[0].id);
    writeSession({ userId: me, mode: 'demo', startedAt: new Date().toISOString() });

    writeDb((db) => {
      // A small, known wardrobe so the combination logic is predictable.
      db.wardrobe = [
        item('w-top', 'Blue shirt', 'Shirts'),
        item('w-bottom', 'Navy trousers', 'Trousers'),
        item('w-shoes', 'White sneakers', 'Shoes'),
        item('w-bag', 'Canvas tote', 'Bags'),
      ];
    });
  });

  it('builds outfits that include the un-saved garment', async () => {
    const { outfits } = await outfitService.recommend(
      preferences({ itemIds: [CANDIDATE.id], extraItems: [CANDIDATE] }),
    );

    expect(outfits.length).toBeGreaterThan(0);
    for (const outfit of outfits) {
      expect(outfit.itemIds).toContain(CANDIDATE.id);
      // The rest of the outfit still comes from the real wardrobe.
      expect(outfit.itemIds.some((id) => id !== CANDIDATE.id)).toBe(true);
    }
  });

  it('never includes the garment when it was not sent', async () => {
    const { outfits } = await outfitService.recommend(preferences());

    expect(outfits.length).toBeGreaterThan(0);
    for (const outfit of outfits) {
      expect(outfit.itemIds.some((id) => id.startsWith(PENDING_ITEM_PREFIX))).toBe(false);
    }
  });

  it('leaves the wardrobe untouched', async () => {
    await outfitService.recommend(
      preferences({ itemIds: [CANDIDATE.id], extraItems: [CANDIDATE] }),
    );

    expect(
      readDb((db) => db.wardrobe.some((entry) => entry.id === CANDIDATE.id)),
    ).toBe(false);
    expect(readDb((db) => db.wardrobe.length)).toBe(4);
  });

  it('refuses to save an outfit that still contains the un-saved garment', async () => {
    const { outfits } = await outfitService.recommend(
      preferences({ itemIds: [CANDIDATE.id], extraItems: [CANDIDATE] }),
    );

    const before = readDb((db) => db.outfits.length);
    await expect(outfitService.save(outfits[0], preferences())).rejects.toThrow(
      /not in your wardrobe yet/i,
    );
    expect(readDb((db) => db.outfits.length)).toBe(before);
  });

  it('still saves outfits built only from real wardrobe items', async () => {
    const { outfits } = await outfitService.recommend(preferences());

    const before = readDb((db) => db.outfits.length);
    const saved = await outfitService.save(outfits[0], preferences());
    expect(saved.itemIds.every((id) => !id.startsWith(PENDING_ITEM_PREFIX))).toBe(true);
    expect(readDb((db) => db.outfits.length)).toBe(before + 1);
  });

  it('refuses an id it was never given', async () => {
    await expect(
      outfitService.recommend(
        // A pending id in the selection, but no matching candidate in the request.
        preferences({ itemIds: [CANDIDATE.id], extraItems: [] }),
      ),
    ).rejects.toThrow(/no longer in your wardrobe/i);
  });
});
