import { beforeEach, describe, expect, it, vi } from 'vitest';

// Demo mode: the recommender runs against the in-browser wardrobe, so no server is involved.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});

import { readDb, writeDb } from '@/services/demo/db';
import { currentUserId, writeSession } from '@/services/session';
import { outfitService } from '@/services/outfit.service';
import { onePerSlot, slotOf, slotViolations } from '@/lib/outfit-slots';
import { PENDING_ITEM_PREFIX, type ClothingItem, type OutfitCandidate, type OutfitPreferences } from '@/types';

/**
 * A recommendation once came back as a jacket and TWO pairs of trousers — a maroon pair and a black
 * pair in the same look. Nothing was "wrong" by the old rules: only repeated *ids* were prevented, so
 * two different trousers were as acceptable as a top and a bottom.
 *
 * These tests pin the rule that fixes it: one garment per body slot, with a dress replacing the top
 * and the bottom at once. The rule has four entry points and all of them are covered here — the
 * helper itself, the demo recommender, the anchored (hand-picked) case, and the preview garment.
 */
function item(
  id: string,
  name: string,
  category: ClothingItem['category'],
  patch: Partial<ClothingItem> = {},
): ClothingItem {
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
    ...patch,
  } as unknown as ClothingItem;
}

const CANDIDATE: OutfitCandidate = {
  id: `${PENDING_ITEM_PREFIX}analysis-2`,
  name: 'Analysed wide-leg trousers',
  category: 'Trousers',
  colorFamily: 'Black',
  style: ['Minimal'],
  condition: 'Excellent',
  imageUrl: '/uploads/analysis-2.jpg',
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

/** Every outfit the recommender returned must be wearable: no slot used twice. */
function expectWearable(outfits: { itemIds: string[] }[], byId: Map<string, ClothingItem>) {
  for (const outfit of outfits) {
    const items = outfit.itemIds
      .map((id) => byId.get(id))
      .filter((entry): entry is ClothingItem => Boolean(entry));
    expect(slotViolations(items)).toEqual([]);
    const slots = items.map((entry) => slotOf(entry.category));
    expect(new Set(slots).size).toBe(slots.length);
  }
}

describe('one garment per body slot', () => {
  let me = '';

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    me = readDb((db) => db.users[0].id);
    writeSession({ userId: me, mode: 'demo', startedAt: new Date().toISOString() });
  });

  it('keeps the first garment of a slot and drops the duplicate', () => {
    const kept = onePerSlot([
      item('maroon', 'Maroon pair of trousers', 'Trousers'),
      item('top', 'Blue shirt', 'Shirts'),
      item('black', 'Black straight trousers', 'Trousers'),
    ]);

    expect(kept.map((entry) => entry.id)).toEqual(['maroon', 'top']);
  });

  it('lets a hand-picked garment win a contested slot', () => {
    const kept = onePerSlot(
      [
        item('black', 'Black straight trousers', 'Trousers'),
        item('maroon', 'Maroon pair of trousers', 'Trousers'),
      ],
      ['maroon'],
    );

    expect(kept.map((entry) => entry.id)).toEqual(['maroon']);
  });

  it('treats a dress as covering the top and the bottom', () => {
    const kept = onePerSlot([
      item('dress', 'Linen midi dress', 'Dresses'),
      item('top', 'White blouse', 'Tops'),
      item('bottom', 'Navy trousers', 'Trousers'),
      item('shoes', 'White sneakers', 'Shoes'),
    ]);

    expect(kept.map((entry) => entry.id)).toEqual(['dress', 'shoes']);
  });

  it('never puts two bottoms in one outfit, even with several pairs in the wardrobe', async () => {
    writeDb((db) => {
      db.wardrobe = [
        item('j-jacket', 'Multicolour embroidery jacket', 'Jackets'),
        item('p-maroon', 'Maroon pair of trousers', 'Trousers'),
        item('p-black', 'Black straight trousers', 'Trousers'),
        item('p-grey', 'Grey chinos', 'Trousers'),
      ];
    });

    const { outfits } = await outfitService.recommend(preferences());
    const byId = new Map(readDb((db) => db.wardrobe).map((entry) => [entry.id, entry]));

    expect(outfits.length).toBeGreaterThan(0);
    expectWearable(outfits, byId);
    for (const outfit of outfits) {
      expect(outfit.itemIds.filter((id) => id.startsWith('p-'))).toHaveLength(1);
    }
  });

  it('does not add a second bottom when the chosen garment is already trousers', async () => {
    writeDb((db) => {
      db.wardrobe = [
        item('top', 'Blue shirt', 'Shirts'),
        item('p-maroon', 'Maroon pair of trousers', 'Trousers'),
        item('p-black', 'Black straight trousers', 'Trousers'),
        item('shoes', 'White sneakers', 'Shoes'),
      ];
    });

    const { outfits } = await outfitService.recommend(preferences({ itemIds: ['p-maroon'] }));
    const byId = new Map(readDb((db) => db.wardrobe).map((entry) => [entry.id, entry]));

    expect(outfits.length).toBeGreaterThan(0);
    expectWearable(outfits, byId);
    for (const outfit of outfits) {
      expect(outfit.itemIds).toContain('p-maroon');
      expect(outfit.itemIds).not.toContain('p-black');
    }
  });

  it('keeps a whole dress outfit free of tops and trousers', async () => {
    writeDb((db) => {
      db.wardrobe = [
        item('dress', 'Linen midi dress', 'Dresses'),
        item('top', 'White blouse', 'Tops'),
        item('p-black', 'Black straight trousers', 'Trousers'),
        item('shoes', 'White sneakers', 'Shoes'),
        item('bag', 'Canvas tote', 'Bags'),
      ];
    });

    const { outfits } = await outfitService.recommend(preferences({ occasion: 'Party' }));
    const byId = new Map(readDb((db) => db.wardrobe).map((entry) => [entry.id, entry]));

    expect(outfits.length).toBeGreaterThan(0);
    expectWearable(outfits, byId);
    const withDress = outfits.filter((outfit) => outfit.itemIds.includes('dress'));
    expect(withDress.length).toBeGreaterThan(0);
    for (const outfit of withDress) {
      expect(outfit.itemIds).not.toContain('top');
      expect(outfit.itemIds).not.toContain('p-black');
    }
  });

  it('gives the previewed garment the bottom slot instead of an owned pair of trousers', async () => {
    writeDb((db) => {
      db.wardrobe = [
        item('top', 'Blue shirt', 'Shirts'),
        item('p-black', 'Black straight trousers', 'Trousers'),
        item('shoes', 'White sneakers', 'Shoes'),
      ];
    });

    const { outfits } = await outfitService.recommend(
      preferences({ itemIds: [CANDIDATE.id], extraItems: [CANDIDATE] }),
    );
    const byId = new Map(
      readDb((db) => db.wardrobe).map((entry) => [entry.id, entry] as const),
    );
    byId.set(CANDIDATE.id, { ...item(CANDIDATE.id, CANDIDATE.name, CANDIDATE.category) });

    expect(outfits.length).toBeGreaterThan(0);
    expectWearable(outfits, byId);
    for (const outfit of outfits) {
      expect(outfit.itemIds).toContain(CANDIDATE.id);
      // The preview garment fills the bottom slot, so the owned trousers must not join it.
      expect(outfit.itemIds).not.toContain('p-black');
    }
  });
});
