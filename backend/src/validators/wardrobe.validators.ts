import { z } from 'zod';
import { CATEGORIES, COLORS, CONDITIONS, LIFECYCLE_ACTIONS, PATTERNS, STYLES } from '../ai/schemas';

export const idParam = z.object({ id: z.string().min(1, 'A record id is required.') });

export const createClothingSchema = z.object({
  name: z.string().trim().min(2, 'Give the item a name.').max(120),
  category: z.enum(CATEGORIES),
  color: z.string().trim().min(1, 'Describe the colour.').max(40),
  colorFamily: z.enum(COLORS),
  pattern: z.enum(PATTERNS).optional(),
  style: z.array(z.enum(STYLES)).max(4).optional(),
  material: z.string().trim().max(120).optional(),
  condition: z.enum(CONDITIONS),
  brand: z.string().trim().max(80).optional(),
  size: z.string().trim().max(40).optional(),
  imageUrl: z.string().min(1, 'Add a photo of the item.'),
  notes: z.string().trim().max(600).optional(),
  lifeCycleStatus: z
    .enum(['In wardrobe', 'Needs repair', 'Listed', 'Donated', 'Exchanged', 'Resold', 'Recycled'])
    .optional(),
});

export const updateClothingSchema = createClothingSchema.partial();

export const wearSchema = z.object({
  notes: z.string().trim().max(300).optional(),
});

export const analysisObjectSchema = z.object({
  id: z.string().optional(),
  category: z.enum(CATEGORIES),
  color: z.string().trim().min(1).max(40),
  colorFamily: z.enum(COLORS),
  pattern: z.enum(PATTERNS),
  style: z.enum(STYLES),
  material: z.string().trim().min(1).max(120),
  condition: z.enum(CONDITIONS),
  confidence: z.record(z.number().min(0).max(1)).default({}),
  observations: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(120),
        severity: z.enum(['none', 'minor', 'moderate', 'notable']),
        detail: z.string().trim().min(1).max(400),
        confidence: z.number().min(0).max(1),
      }),
    )
    .max(8)
    .default([]),
  recommendation: z.enum(LIFECYCLE_ACTIONS),
  explanation: z.string().trim().min(1).max(800),
  alternativeActions: z.array(z.enum(LIFECYCLE_ACTIONS)).max(3).default([]),
  analysedAt: z.string().optional(),
  source: z.enum(['demo', 'backend']),
  engineLabel: z.string().min(1).max(160),
});

export const analyzeSchema = z.object({
  imageUrl: z.string().min(1, 'Upload a photo first.'),
  imageName: z.string().max(200).optional(),
  description: z.string().trim().max(400).optional(),
  categoryHint: z.string().trim().max(40).optional(),
});

export const confirmAnalysisSchema = z.object({
  itemId: z.string().min(1),
  analysis: analysisObjectSchema,
});
