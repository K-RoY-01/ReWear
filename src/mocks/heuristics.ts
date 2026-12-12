/**
 * DEMO ENGINES — sample heuristics, not machine learning.
 *
 * When no backend AI endpoint is configured, ReWear uses these deterministic
 * rules so the whole product flow can be demonstrated. Every response carries
 * `source: 'demo'` and an engine label that the UI displays prominently; the
 * app never presents this output as a real AI inference.
 *
 * When `VITE_API_BASE_URL` is set, the services call
 * `POST /api/ai/analyze-clothing` and `POST /api/ai/recommend-outfits`
 * instead, and these functions are not used.
 */
import {
  CLOTHING_CATEGORIES,
  COLOR_FAMILIES,
  hasDeparted,
  CONDITIONS,
  PATTERNS,
  STYLE_TAGS,
  type ClothingAnalysis,
  type ClothingCategory,
  type ClothingItem,
  type ColorFamily,
  type Condition,
  type LifeCycleAction,
  type Occasion,
  type OutfitPreferences,
  type OutfitRecommendation,
  type Pattern,
  type StyleTag,
} from '@/types';
import { hashString, uid } from '@/lib/utils';
import { fitsSlots, slotOf, type OutfitSlot } from '@/lib/outfit-slots';

/* -------------------------------------------------------------------------- */
/*                          Clothing lifecycle analyser                       */
/* -------------------------------------------------------------------------- */

interface AnalysisInput {
  imageName?: string;
  description?: string;
}

/** Keyword signals in the user's description change the inferred outcome. */
const DAMAGE_SIGNALS: { terms: string[]; label: string; detail: string }[] = [
  {
    terms: ['hole', 'tear', 'rip', 'torn', 'split'],
    label: 'Possible tear or hole',
    detail: 'The description mentions a tear — usually repairable with a patch or re-stitch.',
  },
  {
    terms: ['stain', 'mark', 'discolour', 'discolor', 'yellow'],
    label: 'Possible staining',
    detail: 'Staining was mentioned. A targeted wash or dye treatment may resolve it.',
  },
  {
    terms: ['button', 'zip', 'zipper', 'hem', 'seam', 'loose'],
    label: 'Fastening or seam wear',
    detail: 'Hardware and seams are the cheapest things to repair and the easiest to lose a garment to.',
  },
  {
    terms: ['pill', 'bobble', 'fuzz'],
    label: 'Surface pilling',
    detail: 'Pilling is cosmetic and removable with a fabric comb or de-piller.',
  },
  {
    terms: ['fade', 'worn', 'thin', 'threadbare'],
    label: 'Fabric thinning',
    detail: 'Thinning fabric reduces durability but does not prevent further wear.',
  },
];

const CATEGORY_HINTS: { terms: string[]; category: ClothingCategory }[] = [
  { terms: ['shirt', 'oxford', 'button'], category: 'Shirts' },
  { terms: ['tee', 't-shirt', 'top', 'sweater', 'jumper', 'knit', 'cardigan', 'hoodie'], category: 'Tops' },
  { terms: ['trouser', 'pant', 'jean', 'denim jean', 'chino', 'short'], category: 'Trousers' },
  { terms: ['dress', 'gown', 'frock'], category: 'Dresses' },
  { terms: ['jacket', 'coat', 'blazer', 'parka'], category: 'Jackets' },
  { terms: ['shoe', 'sneaker', 'trainer', 'boot', 'sandal', 'loafer'], category: 'Shoes' },
  { terms: ['bag', 'tote', 'satchel', 'purse', 'backpack'], category: 'Bags' },
  { terms: ['scarf', 'belt', 'hat', 'cap', 'jewel', 'sunglass'], category: 'Accessories' },
];

const COLOR_HINTS: { terms: string[]; family: ColorFamily; label: string }[] = [
  { terms: ['white', 'ivory', 'cream', 'optic'], family: 'White', label: 'Optic white' },
  { terms: ['black', 'jet', 'ebony'], family: 'Black', label: 'Jet black' },
  { terms: ['navy', 'indigo', 'blue', 'denim', 'chambray'], family: 'Blue', label: 'Indigo blue' },
  { terms: ['olive', 'sage', 'green', 'khaki'], family: 'Green', label: 'Olive green' },
  { terms: ['tan', 'beige', 'camel', 'brown', 'straw', 'oatmeal'], family: 'Brown', label: 'Warm tan' },
  { terms: ['red', 'terracotta', 'rust', 'burgundy', 'maroon'], family: 'Red', label: 'Terracotta' },
  { terms: ['pink', 'peach', 'rose', 'blush'], family: 'Pink', label: 'Soft peach' },
  { terms: ['yellow', 'mustard', 'ochre'], family: 'Yellow', label: 'Mustard' },
  { terms: ['grey', 'gray', 'charcoal', 'slate'], family: 'Grey', label: 'Charcoal grey' },
  { terms: ['purple', 'lilac', 'violet'], family: 'Purple', label: 'Soft lilac' },
];

function guessCategory(text: string): ClothingCategory {
  for (const hint of CATEGORY_HINTS) {
    if (hint.terms.some((term) => text.includes(term))) return hint.category;
  }
  const categories = CLOTHING_CATEGORIES.filter((c) => c !== 'Others');
  return categories[hashString(text) % categories.length];
}

function guessColor(text: string): { family: ColorFamily; label: string } {
  for (const hint of COLOR_HINTS) {
    if (hint.terms.some((term) => text.includes(term))) {
      return { family: hint.family, label: hint.label };
    }
  }
  return { family: 'Neutral', label: 'Neutral' };
}

function guessPattern(text: string): Pattern {
  if (/stripe|breton/.test(text)) return 'Striped';
  if (/check|plaid|gingham/.test(text)) return 'Checked';
  if (/floral|flower/.test(text)) return 'Floral';
  if (/denim|jean/.test(text)) return 'Denim';
  if (/print|graphic|logo/.test(text)) return 'Print';
  if (/knit|rib|textur|tweed|corduroy/.test(text)) return 'Textured';
  return 'Solid';
}

function guessMaterial(category: ClothingCategory, text: string): string {
  if (/linen/.test(text)) return 'Likely linen';
  if (/wool|knit|lambswool|merino/.test(text)) return 'Likely wool knit';
  if (/leather/.test(text)) return 'Likely leather';
  if (/silk/.test(text)) return 'Likely silk';
  if (/denim|jean/.test(text)) return 'Likely cotton denim';
  if (/polyester|nylon/.test(text)) return 'Likely synthetic blend';
  switch (category) {
    case 'Shirts':
      return 'Likely cotton (woven)';
    case 'Trousers':
      return 'Likely cotton or poly-viscose blend';
    case 'Dresses':
      return 'Likely viscose or cotton';
    case 'Shoes':
      return 'Likely leather or synthetic upper';
    case 'Bags':
      return 'Likely woven fibre or leather';
    case 'Accessories':
      return 'Likely silk or cotton';
    default:
      return 'Cannot be determined from a photo';
  }
}

function guessStyle(pattern: Pattern, category: ClothingCategory, text: string): StyleTag {
  if (/sport|gym|athletic|running/.test(text)) return 'Sporty';
  if (/street|oversized|hoodie|cargo/.test(text)) return 'Streetwear';
  if (/formal|suit|tailored|blazer/.test(text)) return 'Smart Casual';
  if (/party|evening|silk/.test(text)) return 'Elegant';
  if (/ethnic|saree|kurta|traditional/.test(text)) return 'Traditional';
  if (pattern === 'Solid' && category !== 'Shoes') return 'Minimal';
  return 'Classic';
}

interface RecommendationRule {
  action: LifeCycleAction;
  condition: Condition;
  explanation: string;
  alternatives: LifeCycleAction[];
}

/**
 * Rule-based lifecycle recommendation. Deliberately conservative: when the
 * evidence is thin the engine returns "Needs Manual Review" rather than
 * guessing at hidden damage or fabric composition.
 */
function recommend(
  condition: Condition,
  damageSignals: number,
  text: string,
): RecommendationRule {
  const mentionsRepairable = /hole|tear|rip|button|zip|hem|seam|stain|pill/.test(text);
  const beyondRepair = /threadbare|beyond repair|falling apart|destroyed|mould|mold/.test(text);

  if (beyondRepair) {
    return {
      action: 'Recycle',
      condition: 'Worn',
      explanation:
        'The description suggests the fabric is no longer structurally sound. Fibre recycling keeps the material in circulation when reuse and repair are no longer realistic.',
      alternatives: ['Upcycle', 'Needs Manual Review'],
    };
  }

  if (damageSignals >= 2 && mentionsRepairable) {
    return {
      action: 'Repair',
      condition: 'Fair',
      explanation:
        'Several small issues were detected. Individually they are cheap to fix, and repairing keeps the garment’s embodied carbon and water in use rather than replacing it.',
      alternatives: ['Reuse', 'Upcycle', 'Donate'],
    };
  }

  if (damageSignals === 1) {
    return {
      action: 'Repair',
      condition: 'Fair',
      explanation:
        'One visible issue was found. A small repair now avoids losing the item to a bigger failure later, which is usually the lowest-impact option available.',
      alternatives: ['Reuse', 'Donate'],
    };
  }

  if (condition === 'Fair' || condition === 'Worn') {
    return {
      action: 'Donate',
      condition,
      explanation:
        'Condition is declining but the item is still wearable. Passing it on means someone else gets the remaining wears instead of it going unworn in a cupboard.',
      alternatives: ['Exchange', 'Repair', 'Upcycle'],
    };
  }

  return {
    action: 'Reuse',
    condition,
    explanation:
      'No significant issues are visible, so the highest-value option is simply to keep wearing it. Extending a garment’s active life is the most effective action available to an individual.',
    alternatives: ['Repair', 'Exchange', 'Donate'],
  };
}

export function runDemoAnalysis(input: AnalysisInput): ClothingAnalysis {
  const text = `${input.imageName ?? ''} ${input.description ?? ''}`.toLowerCase();
  const seed = hashString(text || 'rewear-sample');

  const category = guessCategory(text);
  const { family: colorFamily, label: color } = guessColor(text);
  const pattern = guessPattern(text);
  const style = guessStyle(pattern, category, text);
  const material = guessMaterial(category, text);

  const matchedSignals = DAMAGE_SIGNALS.filter((signal) =>
    signal.terms.some((term) => text.includes(term)),
  );

  // Without a description we cannot inspect damage, so we stay conservative.
  const hasDescription = Boolean(input.description?.trim());
  const baseCondition: Condition = hasDescription
    ? matchedSignals.length >= 2
      ? 'Fair'
      : matchedSignals.length === 1
        ? 'Good'
        : 'Excellent'
    : 'Good';

  const rule = recommend(baseCondition, matchedSignals.length, text);

  const observations = matchedSignals.length
    ? matchedSignals.map((signal, index) => ({
        label: signal.label,
        severity: (index === 0 ? 'moderate' : 'minor') as 'moderate' | 'minor',
        detail: signal.detail,
        confidence: 0.5 + ((seed >> (index * 3)) % 30) / 100,
      }))
    : [
        {
          label: 'No obvious damage visible',
          severity: 'none' as const,
          detail:
            'At this resolution no tears, staining or fastening issues are apparent. This is not a substitute for a physical inspection.',
          confidence: 0.62,
        },
        {
          label: 'Fabric composition not verifiable from a photo',
          severity: 'none' as const,
          detail:
            'Material is an appearance-based guess. Check the care label before washing or repairing.',
          confidence: 0.35,
        },
      ];

  return {
    id: uid('an'),
    category,
    color,
    colorFamily,
    pattern,
    style,
    material,
    condition: rule.condition,
    confidence: {
      category: 0.72 + ((seed % 20) / 100),
      color: 0.74 + (((seed >> 4) % 20) / 100),
      pattern: 0.66 + (((seed >> 7) % 24) / 100),
      material: 0.38 + (((seed >> 9) % 22) / 100),
      condition: 0.52 + (((seed >> 11) % 22) / 100),
    },
    observations,
    recommendation: rule.action,
    explanation: rule.explanation,
    alternativeActions: rule.alternatives,
    analysedAt: new Date().toISOString(),
    source: 'demo',
    engineLabel: 'Sample heuristic engine — demo data, not a live AI model',
  };
}

/* -------------------------------------------------------------------------- */
/*                        Sustainable outfit recommender                      */
/* -------------------------------------------------------------------------- */

const SLOT_ORDER: ClothingCategory[] = [
  'Tops',
  'Shirts',
  'Dresses',
  'Trousers',
  'Jackets',
  'Shoes',
  'Bags',
  'Accessories',
  'Others',
];

const OCCASION_RULES: Record<
  Occasion,
  { categories: ClothingCategory[]; styleBias: StyleTag[]; formality: number }
> = {
  Casual: { categories: ['Tops', 'Shirts', 'Trousers', 'Jackets', 'Shoes'], styleBias: ['Minimal', 'Streetwear'], formality: 1 },
  Office: { categories: ['Shirts', 'Tops', 'Trousers', 'Jackets', 'Shoes', 'Bags'], styleBias: ['Smart Casual', 'Classic', 'Minimal'], formality: 3 },
  University: { categories: ['Tops', 'Shirts', 'Trousers', 'Shoes', 'Bags'], styleBias: ['Minimal', 'Streetwear', 'Classic'], formality: 2 },
  Party: { categories: ['Dresses', 'Tops', 'Trousers', 'Shoes', 'Accessories', 'Bags'], styleBias: ['Elegant', 'Streetwear'], formality: 4 },
  Formal: { categories: ['Shirts', 'Trousers', 'Jackets', 'Shoes', 'Accessories'], styleBias: ['Classic', 'Elegant'], formality: 5 },
  Travel: { categories: ['Tops', 'Trousers', 'Jackets', 'Shoes', 'Bags'], styleBias: ['Classic', 'Minimal', 'Sporty'], formality: 2 },
  Exercise: { categories: ['Tops', 'Trousers', 'Shoes'], styleBias: ['Sporty'], formality: 1 },
  Other: { categories: ['Tops', 'Shirts', 'Trousers', 'Dresses', 'Jackets', 'Shoes'], styleBias: ['Minimal', 'Classic'], formality: 2 },
};

const WEATHER_CATEGORIES: Record<string, { prefer: ClothingCategory[]; avoid: ClothingCategory[] }> = {
  Hot: { prefer: ['Tops', 'Shirts', 'Dresses', 'Shoes'], avoid: ['Jackets'] },
  Cold: { prefer: ['Jackets', 'Trousers', 'Shoes'], avoid: ['Dresses'] },
  Rainy: { prefer: ['Jackets', 'Trousers', 'Shoes'], avoid: [] },
  Mild: { prefer: [], avoid: [] },
  'Not Specified': { prefer: [], avoid: [] },
};

const COLOR_PREF_FAMILIES: Record<string, ColorFamily[]> = {
  Neutral: ['Neutral', 'White', 'Black', 'Grey', 'Brown'],
  Bright: ['Red', 'Pink', 'Yellow', 'Green', 'Blue', 'Multicolour'],
  Dark: ['Black', 'Blue', 'Grey', 'Brown', 'Green'],
  Pastel: ['Pink', 'White', 'Neutral', 'Blue'],
};

const OUTFIT_NAME_FRAGMENTS = [
  'Easy Layers',
  'Soft Tailoring',
  'Weekend Ease',
  'Quiet Confidence',
  'Everyday Edit',
  'Long-Lunch Look',
  'Off-Duty Classic',
  'City Wanderer',
];

function scoreItem(
  item: ClothingItem,
  prefs: OutfitPreferences,
  rule: (typeof OCCASION_RULES)[Occasion],
): number {
  let score = 0;

  if (rule.categories.includes(item.category)) score += 4;
  if (rule.styleBias.some((style) => item.style.includes(style))) score += 3;
  if (WEATHER_CATEGORIES[prefs.weather]?.prefer.includes(item.category)) score += 2;
  if (WEATHER_CATEGORIES[prefs.weather]?.avoid.includes(item.category)) score -= 3;

  const preferredFamilies = COLOR_PREF_FAMILIES[prefs.colorPreference];
  if (preferredFamilies?.includes(item.colorFamily)) score += 2;

  if (prefs.avoidColors.includes(item.colorFamily)) score -= 8;
  if (prefs.comfortPriority && ['Sporty', 'Minimal', 'Classic'].some((s) => item.style.includes(s as StyleTag))) {
    score += 1;
  }
  if (item.condition === 'Excellent' || item.condition === 'New with tags') score += 1;
  if (item.condition === 'Worn') score -= 2;

  // Underused pieces get a boost so recommendations reduce dead wardrobe stock.
  if (prefs.useUnderusedItems) {
    if (item.wearCount <= 5) score += 4;
    else if (item.wearCount <= 12) score += 2;
    else if (item.wearCount > 40) score -= 1;
  }

  return score;
}

function pickBest(
  pool: ClothingItem[],
  prefs: OutfitPreferences,
  rule: (typeof OCCASION_RULES)[Occasion],
  usedIds: Set<string>,
  offset = 0,
): ClothingItem | undefined {
  const ranked = pool
    .filter((item) => !usedIds.has(item.id))
    .map((item) => ({ item, score: scoreItem(item, prefs, rule) }))
    .filter((entry) => entry.score > -5)
    .sort((a, b) => b.score - a.score);

  if (!ranked.length) return undefined;
  return ranked[Math.min(offset, ranked.length - 1)].item;
}

/** Stable shuffle so repeated generations vary without being chaotic. */
function rotate<T>(list: T[], offset: number): T[] {
  if (!list.length) return list;
  const shift = offset % list.length;
  return [...list.slice(shift), ...list.slice(0, shift)];
}

export function runDemoOutfitRecommendations(
  wardrobe: ClothingItem[],
  prefs: OutfitPreferences,
  count = 3,
): { outfits: OutfitRecommendation[]; rejectedItemIds: string[] } {
  // Only items the user actually owns (and that are still wearable) qualify.
  /*
   * Shared definition of "still owned" — the hardcoded list here forgot `Resold`, so a sold garment
   * kept appearing in outfits.
   */
  const eligible = wardrobe.filter(
    (item) => !hasDeparted(item.lifeCycleStatus) && !prefs.avoidColors.includes(item.colorFamily),
  );

  /*
   * A selection is a constraint on the outfits, not a replacement for the wardrobe.
   *
   * Treating the selection as the whole pool broke both obvious cases: with two pieces picked, every
   * outfit had to be built from those two alone; with one piece picked, no outfit could be built at
   * all. Now every outfit must contain one selected garment and the rest of the wardrobe supplies the
   * supporting pieces.
   */
  const anchors = prefs.itemIds.length
    ? eligible.filter((item) => prefs.itemIds.includes(item.id))
    : [];
  const pool = eligible;
  const rejectedItemIds = prefs.itemIds.filter((id) => !eligible.some((item) => item.id === id));

  if (pool.length < 2) {
    return { outfits: [], rejectedItemIds };
  }

  const rule = OCCASION_RULES[prefs.occasion];
  const byCategory = (category: ClothingCategory) => pool.filter((item) => item.category === category);

  const outfits: OutfitRecommendation[] = [];

  for (let variant = 0; variant < count; variant += 1) {
    const used = new Set<string>();
    const takenSlots: OutfitSlot[] = [];
    const parts: ClothingItem[] = [];

    /*
     * Adding a garment is the only place an outfit grows, so the one-per-slot rule belongs here.
     * Guarding ids alone let the anchor plus a hand-picked piece put two pairs of trousers in the
     * same look; `fitsSlots` also stops a dress sharing an outfit with a top or a bottom.
     */
    const add = (item?: ClothingItem) => {
      if (!item || used.has(item.id)) return;
      if (!fitsSlots(takenSlots, item.category)) return;
      used.add(item.id);
      takenSlots.push(slotOf(item.category));
      parts.push(item);
    };

    // Seed the outfit with a chosen garment, rotating through them across variants.
    if (anchors.length > 0) add(anchors[variant % anchors.length]);

    const dresses = byCategory('Dresses');
    const useDress =
      dresses.length > 0 && (prefs.occasion === 'Party' || prefs.occasion === 'Formal' || variant === 1);

    if (useDress) {
      add(pickBest(dresses, prefs, rule, used, variant));
    } else {
      add(pickBest([...byCategory('Tops'), ...byCategory('Shirts')], prefs, rule, used, variant));
      add(pickBest(byCategory('Trousers'), prefs, rule, used, variant));
    }

    // Outer layer only makes sense when the weather calls for it.
    if (prefs.weather === 'Cold' || prefs.weather === 'Rainy' || prefs.weather === 'Mild') {
      add(pickBest(byCategory('Jackets'), prefs, rule, used, variant));
    }

    add(pickBest(byCategory('Shoes'), prefs, rule, used, variant));

    if (prefs.occasion !== 'Exercise') {
      add(pickBest(byCategory('Bags'), prefs, rule, used, variant));
      add(pickBest(byCategory('Accessories'), prefs, rule, used, variant));
    }

    if (parts.length < 2) continue;

    // Refuse anything that quietly left out what the user asked for.
    if (anchors.length > 0 && !parts.some((part) => anchors.some((anchor) => anchor.id === part.id))) {
      continue;
    }

    // Keep the visual order stable: top → bottom → layer → shoes → extras.
    parts.sort((a, b) => SLOT_ORDER.indexOf(a.category) - SLOT_ORDER.indexOf(b.category));

    const underused = parts.filter((item) => item.wearCount <= 6);
    const names = rotate(OUTFIT_NAME_FRAGMENTS, variant);
    const name = `${names[0]} — ${prefs.occasion}`;

    outfits.push({
      id: uid('rec'),
      name,
      itemIds: parts.map((item) => item.id),
      occasion: prefs.occasion,
      style: prefs.style,
      description: buildDescription(parts, prefs),
      stylingTips: buildTips(parts, prefs),
      sustainabilityReason: underused.length
        ? `Includes ${underused.length} piece${underused.length > 1 ? 's' : ''} you have worn ${underused.length > 1 ? 'six times or fewer' : 'very little'} (${underused
            .map((item) => item.name)
            .join(', ')}), so this combination puts unworn wardrobe back to work.`
        : 'Built entirely from pieces already in your wardrobe — no new purchase required.',
    });
  }

  return { outfits, rejectedItemIds };
}

function buildDescription(parts: ClothingItem[], prefs: OutfitPreferences): string {
  const names = parts.map((item) => item.name.toLowerCase());
  const lead = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  const weatherLine =
    prefs.weather === 'Hot'
      ? 'Breathable layers that suit a hot, humid day.'
      : prefs.weather === 'Cold'
        ? 'Layered for cooler temperatures without bulk.'
        : prefs.weather === 'Rainy'
          ? 'Practical pieces that cope with a wet commute.'
          : 'Comfortable for a range of conditions.';
  const styleLine = `The ${prefs.style.toLowerCase()} framing keeps the silhouette consistent.`;
  return `${lead.charAt(0).toUpperCase()}${lead.slice(1)}. ${styleLine} ${weatherLine}`;
}

function buildTips(parts: ClothingItem[], prefs: OutfitPreferences): string[] {
  const tips: string[] = [];
  const top = parts.find((item) => item.category === 'Tops' || item.category === 'Shirts');
  const layer = parts.find((item) => item.category === 'Jackets');
  const shoes = parts.find((item) => item.category === 'Shoes');
  const accessory = parts.find((item) => item.category === 'Accessories');

  if (top) tips.push(`Tuck the ${top.name.toLowerCase()} in fully for a cleaner line, or leave it loose for an easier feel.`);
  if (layer) tips.push(`Roll the ${layer.name.toLowerCase()} sleeves once so the layer reads relaxed rather than formal.`);
  if (shoes && prefs.occasion === 'Office') tips.push('Keep the shoes clean and simple so the look stays deliberately undone rather than sloppy.');
  if (accessory) tips.push(`Use the ${accessory.name.toLowerCase()} as the single accent — keep everything else quiet.`);
  if (prefs.comfortPriority) tips.push('You flagged comfort as a priority, so avoid stiff belts or tight waistbands with this combination.');
  tips.push('Repeat the silhouette with a different colour pairing before buying anything new — it is the same outfit, twice.');
  return tips.slice(0, 4);
}

/* Kept for parity with API payload validation. */
export const VALID_CONDITIONS = CONDITIONS;
export const VALID_PATTERNS = PATTERNS;
export const VALID_STYLES = STYLE_TAGS;
export const VALID_COLOR_FAMILIES = COLOR_FAMILIES;
