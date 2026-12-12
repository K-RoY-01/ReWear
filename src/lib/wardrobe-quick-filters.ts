/**
 * The two count badges above the wardrobe grid ("11 analysed", "2 rarely worn") double as filters.
 * The rules live here so the badge count and the filtered list cannot drift apart.
 */
import type { ClothingItem } from '@/types';

export type QuickFilter = 'analysed' | 'rarely-worn' | null;

/** "Rarely worn" means three wears or fewer — the same rule the badge counts. */
export const RARELY_WORN_THRESHOLD = 3;

type Filterable = Pick<ClothingItem, 'wearCount' | 'analysis'>;

export function matchesQuickFilter(item: Filterable, filter: QuickFilter): boolean {
  if (!filter) return true;
  if (filter === 'analysed') return Boolean(item.analysis);
  return item.wearCount <= RARELY_WORN_THRESHOLD;
}

export function applyQuickFilter<T extends Filterable>(items: T[], filter: QuickFilter): T[] {
  if (!filter) return items;
  return items.filter((item) => matchesQuickFilter(item, filter));
}

export function countAnalysed(items: Filterable[]): number {
  return items.filter((item) => matchesQuickFilter(item, 'analysed')).length;
}

export function countRarelyWorn(items: Filterable[]): number {
  return items.filter((item) => matchesQuickFilter(item, 'rarely-worn')).length;
}
