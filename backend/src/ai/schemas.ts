/**
 * Zod schemas for everything the AI is allowed to return.
 *
 * The model's output is never trusted: it is parsed here, normalised, and only
 * then handed to business logic. Anything that fails validation becomes a
 * clean `AI_INVALID_RESPONSE` error rather than a corrupted record.
 */
import { z } from 'zod';

export const CATEGORIES = [
  'Tops',
  'Shirts',
  'Trousers',
  'Dresses',
  'Jackets',
  'Shoes',
  'Bags',
  'Accessories',
  'Others',
] as const;

export const COLORS = [
  'Neutral',
  'White',
  'Black',
  'Blue',
  'Green',
  'Brown',
  'Red',
  'Pink',
  'Yellow',
  'Purple',
  'Grey',
  'Multicolour',
] as const;

export const PATTERNS = [
  'Solid',
  'Striped',
  'Checked',
  'Floral',
  'Graphic',
  'Textured',
  'Print',
  'Denim',
] as const;

export const STYLES = [
  'Minimal',
  'Classic',
  'Streetwear',
  'Smart Casual',
  'Traditional',
  'Elegant',
  'Sporty',
  'Boho',
] as const;

export const CONDITIONS = ['New with tags', 'Excellent', 'Good', 'Fair', 'Worn'] as const;

export const LIFECYCLE_ACTIONS = [
  'Reuse',
  'Repair',
  'Donate',
  'Exchange',
  'Resell',
  'Upcycle',
  'Recycle',
  'Needs Manual Review',
] as const;

const severity = z.enum(['none', 'minor', 'moderate', 'notable']);

export const observationSchema = z.object({
  label: z.string().trim().min(1).max(120),
  severity,
  detail: z.string().trim().min(1).max(400),
  confidence: z.number().min(0).max(1),
});

/**
 * The clothing-analysis contract. `confidence` is per field so the UI can flag
 * a shaky material guess without discarding an otherwise good result.
 */
export const clothingAnalysisSchema = z.object({
  category: z.enum(CATEGORIES),
  color: z.string().trim().min(1).max(40),
  colorFamily: z.enum(COLORS),
  pattern: z.enum(PATTERNS),
  style: z.enum(STYLES),
  possibleMaterial: z.string().trim().min(1).max(120),
  condition: z.enum(CONDITIONS),
  visibleIssues: z.array(observationSchema).max(8).default([]),
  recommendedAction: z.enum(LIFECYCLE_ACTIONS),
  recommendationReason: z.string().trim().min(1).max(600),
  alternativeActions: z.array(z.enum(LIFECYCLE_ACTIONS)).max(3).default([]),
  confidence: z
    .object({
      category: z.number().min(0).max(1),
      color: z.number().min(0).max(1),
      pattern: z.number().min(0).max(1),
      style: z.number().min(0).max(1),
      material: z.number().min(0).max(1),
      condition: z.number().min(0).max(1),
    })
    .partial()
    .default({}),
  overallConfidence: z.number().min(0).max(1),
  /** True when the image was unusable (blurry, not clothing, unreadable). */
  needsReview: z.boolean().default(false),
  reviewReason: z.string().trim().max(300).optional(),
});

export type AiClothingAnalysis = z.infer<typeof clothingAnalysisSchema>;

export const outfitItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  itemIds: z.array(z.string().min(1)).min(2).max(6),
  occasion: z.enum(['Casual', 'Office', 'University', 'Party', 'Formal', 'Travel', 'Exercise', 'Other']),
  style: z.enum(['Minimal', 'Classic', 'Streetwear', 'Smart Casual', 'Traditional', 'Elegant', 'Sporty']),
  description: z.string().trim().min(1).max(400),
  stylingTips: z.array(z.string().trim().min(1).max(160)).max(4).default([]),
  reason: z.string().trim().min(1).max(500),
});

export const outfitResponseSchema = z.object({
  outfits: z.array(outfitItemSchema).min(1).max(4),
});

export type AiOutfitResponse = z.infer<typeof outfitResponseSchema>;
export type AiOutfit = z.infer<typeof outfitItemSchema>;

/** Extracts the first JSON object/array from a model reply (handles fences). */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.search(/[[{]/);
  if (start === -1) throw new Error('No JSON found in model response');
  const end = Math.max(candidate.lastIndexOf('}'), candidate.lastIndexOf(']'));
  if (end === -1) throw new Error('Unterminated JSON in model response');
  return JSON.parse(candidate.slice(start, end + 1));
}
