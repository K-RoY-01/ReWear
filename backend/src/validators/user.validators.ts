import { z } from 'zod';
import { CATEGORIES, STYLES } from '../ai/schemas';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  /*
   * Email was missing from this schema, and zod strips unknown keys — so the field arrived, was
   * silently dropped, and the API answered 200 with the old address. Lower-cased here because the
   * column is unique and logins compare exact strings.
   */
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(5, 'Enter a valid email address.')
    .max(160)
    .email('Enter a valid email address.')
    .optional(),
  location: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(500).optional(),
  avatarUrl: z.string().min(1).optional(),
});

export const notificationPrefsSchema = z.object({
  requests: z.boolean().optional(),
  listings: z.boolean().optional(),
  sustainability: z.boolean().optional(),
  productUpdates: z.boolean().optional(),
  emailDigest: z.boolean().optional(),
});

export const updatePreferencesSchema = z.object({
  fashionInterests: z.array(z.string().trim().max(60)).max(20).optional(),
  preferredCategories: z.array(z.enum(CATEGORIES)).max(9).optional(),
  preferredStyles: z.array(z.enum(STYLES)).max(8).optional(),
  sustainabilityInterests: z.array(z.string().trim().max(60)).max(20).optional(),
  climate: z.string().trim().max(60).optional(),
  onboardingComplete: z.boolean().optional(),
  notifications: notificationPrefsSchema.optional(),
});

export const logActivitySchema = z.object({
  type: z.enum([
    'Clothing reused',
    'Clothing repaired',
    'Clothing donated',
    'Exchange completed',
    'Resale completed',
    'Clothing upcycled',
    'Clothing recycled',
    'Outfit saved',
    'Clothing analysed',
  ]),
  itemName: z.string().trim().max(120).optional(),
  itemId: z.string().min(1).nullable().optional(),
  details: z.string().trim().max(400).optional(),
});
