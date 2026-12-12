/**
 * One garment per body slot.
 *
 * An outfit is a set of garments worn together, so two pairs of trousers are not a bigger outfit —
 * they are a mistake. A recommendation that returned a maroon pair of trousers and a black pair in
 * the same look (with no top) reached the screen because nothing checked categories: the recommender
 * only guarded against repeating the same *id*.
 *
 * The rule lives here so every path — the demo heuristics, the response validator for the live model,
 * and the wardrobe swap picker — applies exactly the same definition of "the same slot".
 */
import type { ClothingCategory } from '@/types';

export type OutfitSlot = 'top' | 'bottom' | 'dress' | 'outer' | 'shoes' | 'bag' | 'accessory' | 'other';

const SLOT_OF: Record<ClothingCategory, OutfitSlot> = {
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

/** Human wording for error copy and the swap dialog. */
export const SLOT_LABELS: Record<OutfitSlot, string> = {
  top: 'top',
  bottom: 'bottom half',
  dress: 'dress',
  outer: 'outer layer',
  shoes: 'pair of shoes',
  bag: 'bag',
  accessory: 'accessory',
  other: 'extra piece',
};

export function slotOf(category: ClothingCategory | string): OutfitSlot {
  return SLOT_OF[category as ClothingCategory] ?? 'other';
}

/**
 * A dress covers the top and the bottom at once, so it cannot share an outfit with either.
 * Everything else conflicts only with its own slot.
 */
export function slotConflicts(a: OutfitSlot, b: OutfitSlot): boolean {
  if (a === b) return true;
  const dress = (x: OutfitSlot, y: OutfitSlot) =>
    (x === 'dress' && (y === 'top' || y === 'bottom')) ||
    (y === 'dress' && (x === 'top' || x === 'bottom'));
  return dress(a, b);
}

/** True when `category` may join an outfit that already fills `taken`. */
export function fitsSlots(taken: Iterable<OutfitSlot>, category: ClothingCategory | string): boolean {
  const slot = slotOf(category);
  for (const used of taken) {
    if (slotConflicts(used, slot)) return false;
  }
  return true;
}

/**
 * Keeps at most one garment per slot, preserving the order the caller supplied.
 *
 * `preferIds` wins a contested slot: a garment the user picked by hand (or the analysed garment they
 * asked to preview) must not be the one dropped when the model also offered another bottom half.
 */
export function onePerSlot<T extends { id: string; category: ClothingCategory }>(
  items: T[],
  preferIds: Iterable<string> = [],
): T[] {
  const must = new Set(preferIds);
  const order = new Map(items.map((item, index) => [item.id, index]));

  // Preferred first, then the caller's own order — so a preferred item claims its slot.
  const ranked = items.map((item, index) => ({
    item,
    index,
    rank: must.has(item.id) ? 0 : 1,
  }));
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

/** Test-and-doc helper: does this set of garments break the one-per-slot rule? */
export function slotViolations(items: { id: string; category: ClothingCategory }[]): string[] {
  const problems: string[] = [];
  const taken: { slot: OutfitSlot; id: string }[] = [];
  for (const item of items) {
    const slot = slotOf(item.category);
    const clash = taken.find((entry) => slotConflicts(entry.slot, slot));
    if (clash) {
      problems.push(
        `${item.id} (${slot}) cannot be worn with ${clash.id} (${clash.slot}) in the same outfit`,
      );
      continue;
    }
    taken.push({ slot, id: item.id });
  }
  return problems;
}
