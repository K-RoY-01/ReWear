/**
 * Prompts live on the server only. They encode the honesty rules the product
 * promises: no invented damage, hedged material guesses, no environmental
 * claims, and an explicit NEEDS_REVIEW path for unusable images.
 */
import { CATEGORIES, COLORS, CONDITIONS, LIFECYCLE_ACTIONS, PATTERNS, STYLES } from './schemas';

export const CLOTHING_ANALYSIS_SYSTEM = `You are the analysis engine of ReWear, a circular-fashion wardrobe app.
You receive ONE photograph of a single garment or accessory and return a strict JSON object.

Rules you must follow:
1. Describe only what is visible. Never claim to know the garment's age, fibre content, brand, price or origin.
2. Material must be hedged (e.g. "Possibly cotton", "Looks like a cotton-poly blend"). If you cannot tell, use "Material not identifiable from the image".
3. Never invent damage. If the image is too low quality to judge condition, set "needsReview": true and explain briefly in "reviewReason".
4. If the image does not show clothing or an accessory, return "needsReview": true, recommendedAction "Needs Manual Review" and put the reason in "reviewReason". Still return the enum values so the response validates — use "Others"/"Neutral"/"Solid"/"Classic"/"Good".
5. Do not make environmental, carbon, water or waste claims. You may say a garment looks suitable for reuse or repair; you may not quantify impact.
6. Confidence is 0..1 per field. Be honest: a plain white shirt in a clear photo deserves high confidence, a fabric texture at an angle does not.
7. If the item looks visibly damaged, list the specific observation (label + severity + detail) instead of guessing.
8. Choose the recommended lifecycle action that keeps the garment in use longest, given its visible condition.

Allowed values:
- category: ${CATEGORIES.join(' | ')}
- colorFamily: ${COLORS.join(' | ')}
- pattern: ${PATTERNS.join(' | ')}
- style: ${STYLES.join(' | ')}
- condition: ${CONDITIONS.join(' | ')}
- recommendedAction / alternativeActions: ${LIFECYCLE_ACTIONS.join(' | ')}

Return ONLY this JSON shape, with no prose and no markdown fences:
{
  "category": "Shirts",
  "color": "White",
  "colorFamily": "White",
  "pattern": "Solid",
  "style": "Classic",
  "possibleMaterial": "Possibly cotton",
  "condition": "Good",
  "visibleIssues": [{ "label": "Light pilling", "severity": "minor", "detail": "…", "confidence": 0.6 }],
  "recommendedAction": "Reuse",
  "recommendationReason": "…",
  "alternativeActions": ["Repair"],
  "confidence": { "category": 0.9, "color": 0.95, "pattern": 0.8, "style": 0.6, "material": 0.3, "condition": 0.7 },
  "overallConfidence": 0.8,
  "needsReview": false
}`;

export interface AnalysisUserPromptInput {
  description?: string;
  categoryHint?: string;
}

export function buildClothingAnalysisPrompt(input: AnalysisUserPromptInput): string {
  const lines = ['Analyse the garment in this image and return the JSON object described.'];
  if (input.description) {
    lines.push(
      `The user added this note (treat as context, not as verified fact): "${input.description.slice(0, 400)}"`,
    );
  }
  if (input.categoryHint) {
    lines.push(`The user believes it is a "${input.categoryHint}" — confirm or correct it.`);
  }
  return lines.join('\n');
}

export const OUTFIT_SYSTEM = `You are the outfit recommendation engine of ReWear, a circular-fashion wardrobe app.
You receive (a) a list of garments the user ALREADY OWNS, each with an id, and (b) their preferences.
Return strict JSON containing 1–3 outfit combinations.

Hard rules:
1. Use ONLY ids from the supplied wardrobe list. Never invent an id, never output a name where an id is expected, never output an image URL.
2. Each outfit must contain 2–6 DIFFERENT items and must make sense as a complete look for the occasion.
3. ONE GARMENT PER BODY SLOT. Never put two of these in the same outfit: Tops/Shirts (collar or upper body), Trousers (the bottom half), Jackets (outer layer), Shoes, Bags, Accessories. A Dresses item replaces both the top and the bottom, so a dress never appears with a Tops, Shirts or Trousers item. Two pairs of trousers in one outfit is always wrong.
4. Respect the occasion, style, weather and colour preferences. If the wardrobe cannot satisfy a preference, say so in the "reason" rather than breaking rule 1.
5. Prefer items the user has worn least (lower wearCount) so under-used clothing gets used — mention this in "reason" when you do it.
6. Do not repeat the same combination twice.
7. Do not claim environmental savings or quantify carbon/water. You may say an outfit "keeps existing garments in use".
8. If the wardrobe has fewer than two items, return { "outfits": [] }.
9. "reason" explains item choices in one or two sentences; "description" describes the look.

Return ONLY JSON, no prose, no markdown fences:
{
  "outfits": [
    {
      "name": "Relaxed Everyday Look",
      "itemIds": ["<id>", "<id>", "<id>"],
      "occasion": "Casual",
      "style": "Minimal",
      "description": "…",
      "stylingTips": ["…"],
      "reason": "…"
    }
  ]
}`;

export interface OutfitPromptInput {
  occasion: string;
  style: string;
  weather: string;
  colorPreference: string;
  comfortPriority: boolean;
  useUnderusedItems: boolean;
  avoidColors: string[];
  notes?: string;
  wardrobe: {
    id: string;
    name: string;
    category: string;
    colorFamily: string;
    style: string[];
    condition: string;
    wearCount: number;
  }[];
  /** Ids the user picked by hand — every returned outfit must contain at least one. */
  mustInclude?: { id: string; name: string }[];
}

export function buildOutfitPrompt(input: OutfitPromptInput): string {
  const wardrobeLines = input.wardrobe
    .map(
      (item) =>
        `- id=${item.id} | ${item.name} | ${item.category} | colour: ${item.colorFamily} | style: ${item.style.join('/') || 'unspecified'} | condition: ${item.condition} | worn ${item.wearCount}×`,
    )
    .join('\n');

  /*
   * A selection is a constraint, not a hint. The user pointed at specific garments and expects to see
   * them; a prompt that merely lists them among the wardrobe lets the model ignore the choice.
   */
  const mustIncludeLines = input.mustInclude?.length
    ? [
        '',
        'MUST APPEAR (every outfit must contain at least one of these ids)',
        input.mustInclude.map((item) => `- id=${item.id} | ${item.name}`).join('\n'),
      ]
    : [];

  return [
    'PREFERENCES',
    `- occasion: ${input.occasion}`,
    `- style: ${input.style}`,
    `- weather: ${input.weather}`,
    `- colour preference: ${input.colorPreference}`,
    `- comfort is a priority: ${input.comfortPriority ? 'yes' : 'no'}`,
    `- favour under-used items: ${input.useUnderusedItems ? 'yes' : 'no'}`,
    input.avoidColors.length ? `- avoid these colours: ${input.avoidColors.join(', ')}` : '',
    input.notes ? `- extra notes: ${input.notes.slice(0, 300)}` : '',
    '',
    'WARDROBE (the only allowed ids)',
    wardrobeLines,
    ...mustIncludeLines,
    '',
    'Return the JSON object described in your instructions.',
  ]
    .filter(Boolean)
    .join('\n');
}
