import { z } from 'zod';
import { CATEGORIES, COLORS, CONDITIONS, PATTERNS, STYLES } from '../ai/schemas';

const LISTING_TYPES = ['Exchange', 'Donation', 'Sale', 'Repair'] as const;

export const createListingSchema = z.object({
  title: z.string().trim().min(4, 'Give the listing a title.').max(120),
  description: z.string().trim().min(10, 'Describe the item in a little more detail.').max(2000),
  category: z.enum(CATEGORIES),
  condition: z.enum(CONDITIONS),
  listingType: z.enum(LISTING_TYPES),
  location: z.string().trim().min(2, 'Where is the item?' ).max(120),
  images: z.array(z.string().min(1)).min(1, 'Add at least one photo.').max(4),
  price: z.coerce.number().min(0).max(1_000_000).optional(),
  exchangePreference: z.string().trim().max(400).optional(),
  donationNote: z.string().trim().max(400).optional(),
  repairServiceType: z.string().trim().max(120).optional(),
  repairTurnaround: z.string().trim().max(120).optional(),
  repairIncludes: z.array(z.string().trim().max(120)).max(8).optional(),
  size: z.string().trim().max(40).optional(),
  brand: z.string().trim().max(80).optional(),
  wardrobeItemId: z.string().min(1).nullable().optional(),
});

/*
 * `wardrobeItemId` used to be omitted here, so the link could never be added or changed after the
 * listing was created. That left every older listing permanently unlinked — and an unlinked listing
 * has no wardrobe item to mark as exchanged when a transaction completes.
 */
export const updateListingSchema = createListingSchema.partial();

export const listingStatusSchema = z.object({ status: z.enum(['Active', 'Inactive']) });

export const createRequestSchema = z.object({
  listingId: z.string().min(1),
  message: z.string().trim().max(800).optional(),
  offeredItemId: z.string().min(1).optional(),
  // A buyer's offer on a sale. Empty means the asking price stands.
  offerPrice: z.coerce.number().positive().max(1_000_000).optional(),
});

/*
 * Cash on delivery. The address is the only thing the buyer must supply, and it has to be complete
 * enough for a courier: a name to ask for, a number to call, a street address and a city.
 */
export const deliveryAddressSchema = z.object({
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

export const purchaseSchema = deliveryAddressSchema;

export const deliveryRequestSchema = deliveryAddressSchema.extend({
  transactionId: z.string().min(1),
});

export const respondRequestSchema = z.object({
  status: z.enum(['Accepted', 'Rejected', 'Completed']),
});

export const transactionStatusSchema = z.object({
  status: z.enum(['Dispatched', 'Completed', 'Cancelled']),
});

export const listingQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().optional(),
  condition: z.string().optional(),
  type: z.string().optional(),
  location: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['newest', 'oldest', 'price-low', 'price-high', 'condition']).optional(),
  status: z.enum(['Active', 'Pending', 'Completed', 'Inactive']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(52).optional(),
});

// Referenced to keep the imports meaningful if the taxonomy grows.
export const MARKETPLACE_TAXONOMY = { CATEGORIES, CONDITIONS, PATTERNS, STYLES, COLORS, LISTING_TYPES };
export type ListingTypeValue = (typeof LISTING_TYPES)[number];
