import { z } from 'zod';

const OCCASIONS = ['Casual', 'Office', 'University', 'Party', 'Formal', 'Travel', 'Exercise', 'Other'] as const;
const STYLES = ['Minimal', 'Classic', 'Streetwear', 'Smart Casual', 'Traditional', 'Elegant', 'Sporty'] as const;
const WEATHER = ['Hot', 'Cold', 'Rainy', 'Mild', 'Not Specified'] as const;
const COLORS = ['Neutral', 'Bright', 'Dark', 'Pastel', 'No Preference'] as const;
const COLOR_FAMILIES = [
  'Neutral', 'White', 'Black', 'Blue', 'Green', 'Brown', 'Red', 'Pink', 'Yellow', 'Purple', 'Grey', 'Multicolour',
] as const;

/*
 * A garment that is not in the wardrobe yet — an analysed item the user is considering. Up to three,
 * because the point is "would this go with what I own?", not importing a second wardrobe.
 */
export const outfitCandidateSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  category: z.enum([
    'Tops', 'Shirts', 'Trousers', 'Dresses', 'Jackets', 'Shoes', 'Bags', 'Accessories', 'Others',
  ]),
  colorFamily: z.enum(COLOR_FAMILIES),
  style: z.array(z.enum(STYLES)).max(6).default([]),
  condition: z.enum(['New with tags', 'Excellent', 'Good', 'Fair', 'Worn']),
  imageUrl: z.string().max(500).optional(),
});

export const preferencesSchema = z.object({
  occasion: z.enum(OCCASIONS),
  style: z.enum(STYLES),
  weather: z.enum(WEATHER),
  colorPreference: z.enum(COLORS),
  comfortPriority: z.boolean().default(false),
  useUnderusedItems: z.boolean().default(false),
  avoidColors: z.array(z.enum(COLOR_FAMILIES)).max(8).default([]),
  itemIds: z.array(z.string().min(1)).max(60).default([]),
  extraItems: z.array(outfitCandidateSchema).max(3).default([]),
  notes: z.string().trim().max(400).optional(),
});

export const recommendSchema = z.object({ preferences: preferencesSchema });

export const saveOutfitSchema = z.object({
  name: z.string().trim().min(2, 'Give the outfit a name.').max(80),
  itemIds: z.array(z.string().min(1)).min(2, 'An outfit needs at least two items.').max(6),
  occasion: z.enum(OCCASIONS),
  style: z.enum(STYLES),
  description: z.string().trim().min(1).max(400),
  stylingTips: z.array(z.string().trim().max(160)).max(4).default([]),
  reason: z.string().trim().max(600).optional(),
  sustainabilityReason: z.string().trim().max(600).optional(),
  preferences: preferencesSchema.partial().optional(),
});
