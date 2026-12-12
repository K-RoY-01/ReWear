import { z } from 'zod';
import {
  CLOTHING_CATEGORIES,
  COLOR_FAMILIES,
  CONDITIONS,
  LISTING_TYPES,
  PATTERNS,
  STYLE_TAGS,
} from '@/types';

/** Reusable field schemas so validation stays consistent across every form. */
export const emailSchema = z
  .string()
  .min(1, 'Email address is required')
  .email('Enter a valid email address')
  .max(160, 'Email address is too long');

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Password must be 72 characters or fewer')
  .regex(/[a-zA-Z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const signUpSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name').max(80, 'Name is too long'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms to continue' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type SignUpValues = z.infer<typeof signUpSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().optional(),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const clothingItemSchema = z.object({
  name: z.string().trim().min(2, 'Give this item a name').max(80, 'Name is too long'),
  category: z.enum(CLOTHING_CATEGORIES),
  color: z.string().trim().min(2, 'Describe the colour').max(40, 'Colour is too long'),
  colorFamily: z.enum(COLOR_FAMILIES),
  pattern: z.enum(PATTERNS),
  style: z.array(z.enum(STYLE_TAGS)).min(1, 'Pick at least one style'),
  material: z.string().trim().max(60, 'Material is too long').optional(),
  condition: z.enum(CONDITIONS),
  brand: z.string().trim().max(60, 'Brand is too long').optional(),
  size: z.string().trim().max(20, 'Size is too long').optional(),
  notes: z.string().trim().max(500, 'Keep notes under 500 characters').optional(),
  imageUrl: z.string().min(1, 'Add a photo of this item'),
});

export type ClothingItemValues = z.infer<typeof clothingItemSchema>;

export const analysisReviewSchema = z.object({
  category: z.enum(CLOTHING_CATEGORIES),
  color: z.string().trim().min(2, 'Describe the colour').max(40, 'Colour is too long'),
  colorFamily: z.enum(COLOR_FAMILIES),
  pattern: z.enum(PATTERNS),
  style: z.enum(STYLE_TAGS),
  // 120 matches the API (backend/src/validators/wardrobe.validators.ts). The analyzer writes a
  // descriptive sentence rather than a single word, and a 60-character cap rejected valid analyses
  // (e.g. "Looks like a textured linen or synthetic blend with crochet trim" is 64).
  material: z.string().trim().min(2, 'Add a material (or "Unsure")').max(120, 'Material is too long'),
  condition: z.enum(CONDITIONS),
});

export type AnalysisReviewValues = z.infer<typeof analysisReviewSchema>;

export const listingSchema = z
  .object({
    title: z.string().trim().min(6, 'Use at least 6 characters').max(90, 'Title is too long'),
    description: z
      .string()
      .trim()
      .min(20, 'Describe the item in at least 20 characters')
      .max(1200, 'Description is too long'),
    category: z.enum(CLOTHING_CATEGORIES),
    condition: z.enum(CONDITIONS),
    listingType: z.enum(LISTING_TYPES),
    location: z.string().trim().min(2, 'Add a location').max(80, 'Location is too long'),
    price: z
      .union([z.string(), z.number()])
      .optional()
      .transform((value) => (value === '' || value === undefined ? undefined : Number(value)))
      .refine((value) => value === undefined || (!Number.isNaN(value) && value >= 0), {
        message: 'Enter a valid price',
      }),
    exchangePreference: z.string().trim().max(160, 'Keep this under 160 characters').optional(),
    donationNote: z.string().trim().max(300, 'Keep this under 300 characters').optional(),
    repairServiceType: z.string().trim().max(80, 'Keep this under 80 characters').optional(),
    repairTurnaround: z.string().trim().max(80, 'Keep this under 80 characters').optional(),
    size: z.string().trim().max(20, 'Size is too long').optional(),
    brand: z.string().trim().max(60, 'Brand is too long').optional(),
    images: z.array(z.string()).min(1, 'Add at least one photo'),
  })
  .superRefine((data, ctx) => {
    if (data.listingType === 'Sale' && (data.price === undefined || data.price <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['price'],
        message: 'Add a price for a resale listing',
      });
    }
    if (data.listingType === 'Exchange' && !data.exchangePreference) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exchangePreference'],
        message: 'Describe what you would like in exchange',
      });
    }
    if (data.listingType === 'Repair' && !data.repairServiceType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['repairServiceType'],
        message: 'Describe the repair or upcycling service offered',
      });
    }
  });

export type ListingFormValues = z.infer<typeof listingSchema>;

export const requestSchema = z.object({
  message: z.string().trim().min(10, 'Add a short message (10+ characters)').max(500, 'Message is too long'),
  offeredItemId: z.string().optional(),
  /*
   * A buyer's offer on a sale. Empty string is what an untouched number input holds, so it has to be
   * an accepted value rather than a validation error — "no offer" is a legitimate answer.
   */
  offerPrice: z
    .union([z.literal(''), z.coerce.number().positive('Enter an amount above zero')])
    .optional(),
});

export type RequestValues = z.infer<typeof requestSchema>;

/*
 * Cash-on-delivery checkout. The address is the only input, and it has to be complete enough for a
 * courier to actually find someone — a name, a callable number, a street address and a city.
 */
export const deliverySchema = z.object({
  recipientName: z.string().trim().min(2, 'Who should the courier ask for?').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{6,20}$/, 'Enter a phone number the courier can call on arrival.'),
  addressLine1: z.string().trim().min(8, 'Enter the full address — house, road and area.').max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, 'Which city or town is this going to?').max(80),
  postcode: z.string().trim().max(20).optional(),
  landmark: z.string().trim().max(160).optional(),
  instructions: z.string().trim().max(400).optional(),
});

export type DeliveryValues = z.infer<typeof deliverySchema>;

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(80, 'Name is too long'),
  email: emailSchema,
  location: z.string().trim().min(2, 'Add your city').max(80, 'Location is too long'),
  bio: z.string().trim().max(240, 'Keep your bio under 240 characters').optional(),
  avatarUrl: z.string().optional(),
});

export type ProfileValues = z.infer<typeof profileSchema>;

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>;

/** Lightweight strength meter used by the sign-up form. */
export function passwordStrength(password: string) {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const capped = Math.min(score, 4);
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score: capped, label: labels[capped] ?? 'Weak' };
}
