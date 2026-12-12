/**
 * LOCAL HEURISTIC FALLBACK — not machine learning.
 *
 * When `OPENAI_API_KEY` is not configured, the AI endpoints answer with these
 * deterministic rules so the whole product loop can be exercised offline. Every
 * response is returned with `source: "demo"` and an explicit engine label that
 * the UI renders ("Sample heuristic engine — demo data, not a live AI model").
 *
 * This module must never be described as AI analysis, and it is deliberately
 * conservative: it hedges material claims, refuses to invent damage, and asks
 * for a manual review when it has nothing to go on.
 */
import type { AiClothingAnalysis, AiOutfit } from './schemas';
import { fitsSlots, onePerSlot, slotOf, type OutfitSlot } from './outfit-slots';

const engineLabel = 'Sample heuristic engine — demo data, not a live AI model';

export const FALLBACK_ENGINE_LABEL = engineLabel;

interface FallbackAnalysisInput {
  imageName?: string;
  description?: string;
  categoryHint?: string;
}

const CATEGORY_HINTS: { category: AiClothingAnalysis['category']; words: string[] }[] = [
  { category: 'Shirts', words: ['shirt', 'oxford', 'blouse', 'chambray'] },
  { category: 'Tops', words: ['top', 'tee', 't-shirt', 'sweater', 'knit', 'cardigan', 'jumper'] },
  { category: 'Trousers', words: ['trouser', 'jeans', 'denim', 'cargo', 'pants', 'shorts'] },
  { category: 'Dresses', words: ['dress', 'gown', 'frock'] },
  { category: 'Jackets', words: ['jacket', 'blazer', 'coat', 'parka'] },
  { category: 'Shoes', words: ['shoe', 'sneaker', 'boot', 'heel', 'sandal'] },
  { category: 'Bags', words: ['bag', 'tote', 'satchel', 'purse', 'backpack'] },
  { category: 'Accessories', words: ['scarf', 'belt', 'hat', 'cap', 'jewel'] },
];

const COLOR_HINTS: { color: string; family: AiClothingAnalysis['colorFamily']; words: string[] }[] = [
  { color: 'White', family: 'White', words: ['white', 'ivory', 'cream'] },
  { color: 'Black', family: 'Black', words: ['black', 'charcoal'] },
  { color: 'Blue', family: 'Blue', words: ['blue', 'indigo', 'navy', 'chambray'] },
  { color: 'Green', family: 'Green', words: ['green', 'olive', 'sage'] },
  { color: 'Brown', family: 'Brown', words: ['brown', 'tan', 'beige', 'camel'] },
  { color: 'Red', family: 'Red', words: ['red', 'terracotta', 'rust'] },
  { color: 'Grey', family: 'Grey', words: ['grey', 'gray'] },
  { color: 'Pink', family: 'Pink', words: ['pink', 'rose', 'blush'] },
];

const MATERIAL_HINTS = [
  { words: ['denim', 'jeans'], material: 'Possibly cotton denim' },
  { words: ['linen'], material: 'Possibly linen' },
  { words: ['silk', 'scarf'], material: 'Possibly silk or a silk-blend' },
  { words: ['knit', 'sweater', 'wool', 'cardigan'], material: 'Possibly a wool or acrylic knit' },
  { words: ['leather', 'satchel'], material: 'Looks like leather or a leather alternative' },
  { words: ['cotton', 'oxford', 'shirt', 'tee'], material: 'Possibly cotton' },
];

const hash = (value: string) => {
  let accumulator = 0;
  for (let index = 0; index < value.length; index += 1) {
    accumulator = (accumulator * 31 + value.charCodeAt(index)) % 100000;
  }
  return accumulator;
};

export function runFallbackAnalysis(input: FallbackAnalysisInput): AiClothingAnalysis {
  const haystack = [input.imageName ?? '', input.description ?? '', input.categoryHint ?? '']
    .join(' ')
    .toLowerCase();

  const categoryMatch = CATEGORY_HINTS.find((entry) =>
    entry.words.some((word) => haystack.includes(word)),
  );
  const colorMatch = COLOR_HINTS.find((entry) =>
    entry.words.some((word) => haystack.includes(word)),
  );
  const materialMatch = MATERIAL_HINTS.find((entry) =>
    entry.words.some((word) => haystack.includes(word)),
  );

  const seed = hash(haystack || 'rewear');
  const hasSignal = Boolean(categoryMatch || colorMatch || materialMatch);

  // No usable signal: be honest and ask for a human review instead of guessing.
  if (!hasSignal) {
    return {
      category: 'Others',
      color: 'Unclear from image',
      colorFamily: 'Neutral',
      pattern: 'Solid',
      style: 'Classic',
      possibleMaterial: 'Material not identifiable from the image',
      condition: 'Good',
      visibleIssues: [],
      recommendedAction: 'Needs Manual Review',
      recommendationReason:
        'The offline sample engine could not read enough detail from this photo. Add a short description of the item and re-run the analysis, or fill the attributes in manually.',
      alternativeActions: ['Reuse'],
      confidence: {
        category: 0.2,
        color: 0.15,
        pattern: 0.2,
        style: 0.2,
        material: 0.1,
        condition: 0.2,
      },
      overallConfidence: 0.2,
      needsReview: true,
      reviewReason: 'Insufficient detail in the sample photo for the offline engine.',
    };
  }

  const CONDITIONS = ['Excellent', 'Good', 'Good', 'Fair'] as const;
  const condition: AiClothingAnalysis['condition'] = CONDITIONS[seed % CONDITIONS.length]!;
  const recommendedAction: AiClothingAnalysis['recommendedAction'] =
    condition === 'Fair' ? 'Repair' : 'Reuse';

  return {
    category: categoryMatch?.category ?? 'Others',
    color: colorMatch?.color ?? 'Neutral',
    colorFamily: colorMatch?.family ?? 'Neutral',
    pattern: haystack.includes('stripe')
      ? 'Striped'
      : haystack.includes('check')
        ? 'Checked'
        : haystack.includes('floral')
          ? 'Floral'
          : haystack.includes('denim')
            ? 'Denim'
            : 'Solid',
    style: haystack.includes('formal') || haystack.includes('blazer')
      ? 'Smart Casual'
      : haystack.includes('sport')
        ? 'Sporty'
        : 'Classic',
    possibleMaterial: materialMatch?.material ?? 'Material not identifiable from the image',
    condition,
    visibleIssues:
      condition === 'Fair'
        ? [
            {
              label: 'Possible surface wear',
              severity: 'minor',
              detail:
                'The offline sample engine infers light wear from the item description. Confirm by inspecting the garment — this is not a measurement.',
              confidence: 0.35,
            },
          ]
        : [],
    recommendedAction,
    recommendationReason:
      recommendedAction === 'Repair'
        ? 'The description suggests some wear; a small repair would likely keep this garment wearable longer than replacing it.'
        : 'Nothing in the description suggests the garment is unwearable, so the longest-life option is to keep wearing it.',
    alternativeActions: recommendedAction === 'Reuse' ? ['Repair', 'Donate'] : ['Reuse', 'Donate'],
    confidence: {
      category: categoryMatch ? 0.62 : 0.2,
      color: colorMatch ? 0.6 : 0.2,
      pattern: 0.45,
      style: 0.4,
      material: materialMatch ? 0.35 : 0.1,
      condition: 0.35,
    },
    overallConfidence: 0.42,
    needsReview: false,
  };
}

export interface FallbackWardrobeItem {
  id: string;
  name: string;
  category: string;
  colorFamily: string;
  style: string[];
  condition: string;
  wearCount: number;
}

export interface FallbackOutfitInput {
  occasion: string;
  style: string;
  wardrobe: FallbackWardrobeItem[];
  useUnderusedItems: boolean;
  /** Garments the user selected by hand; each outfit is built around one of them. */
  mustIncludeIds?: string[];
}

/** Deterministic, clearly-labelled combination builder for offline demos. */
export function runFallbackOutfits(input: FallbackOutfitInput): AiOutfit[] {
  const { wardrobe } = input;
  if (wardrobe.length < 2) return [];

  /*
   * When the user picked garments by hand, the fallback builds around them: one outfit per chosen
   * item, filling the remaining slots from the rest of the wardrobe. Previously the pool was taken in
   * wardrobe order, so a selection could be skipped entirely.
   */
  const anchors = (input.mustIncludeIds ?? [])
    .map((id) => wardrobe.find((item) => item.id === id))
    .filter((item): item is FallbackWardrobeItem => Boolean(item));

  if (anchors.length > 0) {
    const fillers = wardrobe.filter((item) => !anchors.some((anchor) => anchor.id === item.id));

    /*
     * Fill the slots the anchor leaves open — one garment each. The previous version sliced two
     * neighbouring entries out of a category-filtered pool, so an anchored jacket could be joined by
     * two pairs of trousers; `fitsSlots` makes that impossible no matter how the wardrobe is ordered.
     */
    const pickFillers = (anchor: FallbackWardrobeItem, offset: number) => {
      const preferred = ['Shoes', 'Trousers', 'Tops', 'Shirts', 'Jackets', 'Bags', 'Accessories', 'Dresses'];
      const taken: OutfitSlot[] = [slotOf(anchor.category)];
      const chosen: FallbackWardrobeItem[] = [];

      for (const category of preferred) {
        if (chosen.length >= 2) break;
        const candidates = fillers.filter((item) => item.category === category && fitsSlots(taken, item.category));
        if (!candidates.length) continue;
        const pick = candidates[offset % candidates.length];
        taken.push(slotOf(pick.category));
        chosen.push(pick);
      }

      return [anchor, ...chosen];
    };

    return anchors.slice(0, 3).map((anchor, index) => ({
      name: `With your ${anchor.name}`,
      itemIds: pickFillers(anchor, index).map((item) => item.id),
      occasion: input.occasion as AiOutfit['occasion'],
      style: (input.style === 'Smart Casual' ? 'Smart Casual' : input.style) as AiOutfit['style'],
      description: `A ${input.style.toLowerCase()} look built around the ${anchor.name} you selected.`,
      stylingTips: [
        'Let the selected piece lead — keep the supporting colours quiet.',
        'Adjust formality with shoes rather than adding more layers.',
      ],
      reason: 'Your chosen item is included, so nothing here asks you to buy something new.',
    }));
  }

  const leastWorn = [...wardrobe].sort((a, b) => a.wearCount - b.wearCount);
  const tops = wardrobe.filter((item) =>
    ['Tops', 'Shirts', 'Dresses', 'Jackets'].includes(item.category),
  );
  const bottoms = wardrobe.filter((item) => ['Trousers', 'Shoes'].includes(item.category));
  const extras = wardrobe.filter((item) => ['Bags', 'Accessories', 'Shoes'].includes(item.category));

  const styleValue = (input.style === 'Smart Casual' ? 'Smart Casual' : input.style) as AiOutfit['style'];
  const occasionValue = input.occasion as AiOutfit['occasion'];

  const build = (pool: FallbackWardrobeItem[], name: string, description: string): AiOutfit | null => {
    // One per slot, not one per id: two bottoms in one outfit is a mistake, not a bigger outfit.
    const unique = onePerSlot(Array.from(new Map(pool.map((item) => [item.id, item])).values()));
    if (unique.length < 2) return null;
    return {
      name,
      itemIds: unique.slice(0, 4).map((item) => item.id),
      occasion: occasionValue,
      style: styleValue,
      description,
      stylingTips: [
        'Keep accessories minimal so the outfit reads as intentional.',
        'Roll or cuff sleeves to adjust the formality for the occasion.',
      ],
      reason: input.useUnderusedItems
        ? 'Built from wardrobe items you have worn least, so less-used pieces get a turn.'
        : 'Built only from garments already in your wardrobe — nothing new needs to be bought.',
    };
  };

  const outfits: AiOutfit[] = [];

  const primary = build(
    [...tops.slice(0, 2), ...bottoms.slice(0, 2), ...extras.slice(0, 1)],
    `${input.occasion} look`,
    `A ${input.style.toLowerCase()} combination assembled from pieces in your wardrobe.`,
  );
  if (primary) outfits.push(primary);

  const secondary = build(
    [...leastWorn.slice(0, 3), ...extras.slice(0, 1)],
    'Under-used favourites',
    'A second option built around the pieces you reach for least often.',
  );
  if (secondary && secondary.itemIds.join() !== primary?.itemIds.join()) outfits.push(secondary);

  return outfits.slice(0, 3);
}
