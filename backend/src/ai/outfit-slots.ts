/**
 * One garment per body slot — server-side copy of `src/lib/outfit-slots.ts`.
 *
 * The backend cannot import from the frontend tree, so the rule is duplicated rather than shared.
 * Keep the two files in step: the demo recommender in the browser and the live model on the server
 * must agree on what a valid outfit is, otherwise the same wardrobe produces two different answers.
 */

export type OutfitSlot = 'top' | 'bottom' | 'dress' | 'outer' | 'shoes' | 'bag' | 'accessory' | 'other';

const SLOT_OF: Record<string, OutfitSlot> = {
  Tops: 'top',
  Shirts: 'top',
  Trousers: 'bottom',
  Dresses: 'dress',
  Jackets: 'outer',
  Shoes: 'shoes',
  Bags: 'bag',
  Accessories: 'accessory',
  Others: 'other',
};

export function slotOf(category: string): OutfitSlot {
  return SLOT_OF[category] ?? 'other';
}

/** A dress covers the top and the bottom at once, so it cannot share an outfit with either. */
export function slotConflicts(a: OutfitSlot, b: OutfitSlot): boolean {
  if (a === b) return true;
  const dress = (x: OutfitSlot, y: OutfitSlot) =>
    (x === 'dress' && (y === 'top' || y === 'bottom')) ||
    (y === 'dress' && (x === 'top' || x === 'bottom'));
  return dress(a, b);
}

export function fitsSlots(taken: Iterable<OutfitSlot>, category: string): boolean {
  const slot = slotOf(category);
  for (const used of taken) {
    if (slotConflicts(used, slot)) return false;
  }
  return true;
}

/**
 * Keeps at most one garment per slot, preserving the supplied order. Ids in `preferIds` claim their
 * slot first, so a garment the user selected by hand is never the one dropped.
 */
export function onePerSlot<T extends { id: string; category: string }>(
  items: T[],
  preferIds: Iterable<string> = [],
): T[] {
  const must = new Set(preferIds);
  const order = new Map(items.map((item, index) => [item.id, index]));

  const ranked = items.map((item, index) => ({ item, index, rank: must.has(item.id) ? 0 : 1 }));
  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);

  const taken: OutfitSlot[] = [];
  const kept: T[] = [];
  for (const { item } of ranked) {
    if (!fitsSlots(taken, item.category)) continue;
    taken.push(slotOf(item.category));
    kept.push(item);
  }

  return kept.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}
