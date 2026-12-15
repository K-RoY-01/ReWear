/**
 * Enum bridge between the database (UPPER_SNAKE Prisma enums) and the API
 * contract (the human labels the existing React UI renders).
 *
 * Keeping the translation in one place means a schema change can never leak a
 * raw `NEW_WITH_TAGS` string into the UI.
 */
import type {
  ActivityType as PrismaActivityType,
  AnalysisSource,
  ListingType as PrismaListingType,
  RequestType as PrismaRequestType,
} from '@prisma/client';

type BiMap<T extends string, U extends string> = {
  /** Database enum → API label. */
  toApi: (value: T) => U;
  /** API label → database enum (throws on an unknown label). */
  toDb: (value: string) => T;
  /** Lenient lookup for values coming from validated-but-loose input. */
  fromApi: (value: string) => T | undefined;
  values: readonly U[];
};

function biMap<T extends string, U extends string>(
  entries: readonly (readonly [T, U])[],
  strictMessage: string,
): BiMap<T, U> {
  const toApiMap = new Map<string, string>(entries as unknown as [string, string][]);
  const toDbMap = new Map<string, string>(entries.map(([db, api]) => [api, db]));

  return {
    toApi: (value: T) => (toApiMap.get(value) ?? value) as U,
    // Accepts a plain string so callers can pass validated request payloads
    // without casting; an unknown label is a hard error, never a silent default.
    toDb: (value: string) => {
      const found = toDbMap.get(value);
      if (!found) throw new Error(`${strictMessage}: ${String(value)}`);
      return found as T;
    },
    fromApi: (value: string) => toDbMap.get(value) as T | undefined,
    values: entries.map(([, api]) => api) as readonly U[],
  };
}

export const categoryMap = biMap(
  [
    ['Tops', 'Tops'],
    ['Shirts', 'Shirts'],
    ['Trousers', 'Trousers'],
    ['Dresses', 'Dresses'],
    ['Jackets', 'Jackets'],
    ['Shoes', 'Shoes'],
    ['Bags', 'Bags'],
    ['Accessories', 'Accessories'],
    ['Others', 'Others'],
  ] as const,
  'Unknown clothing category',
);

export const conditionMap = biMap(
  [
    ['NEW_WITH_TAGS', 'New with tags'],
    ['EXCELLENT', 'Excellent'],
    ['GOOD', 'Good'],
    ['FAIR', 'Fair'],
    ['WORN', 'Worn'],
  ] as const,
  'Unknown condition',
);

export const colorFamilyMap = biMap(
  [
    ['Neutral', 'Neutral'],
    ['White', 'White'],
    ['Black', 'Black'],
    ['Blue', 'Blue'],
    ['Green', 'Green'],
    ['Brown', 'Brown'],
    ['Red', 'Red'],
    ['Pink', 'Pink'],
    ['Yellow', 'Yellow'],
    ['Purple', 'Purple'],
    ['Grey', 'Grey'],
    ['Multicolour', 'Multicolour'],
  ] as const,
  'Unknown colour family',
);

export const patternMap = biMap(
  [
    ['Solid', 'Solid'],
    ['Striped', 'Striped'],
    ['Checked', 'Checked'],
    ['Floral', 'Floral'],
    ['Graphic', 'Graphic'],
    ['Textured', 'Textured'],
    ['Print', 'Print'],
    ['Denim', 'Denim'],
  ] as const,
  'Unknown pattern',
);

export const styleTagMap = biMap(
  [
    ['Minimal', 'Minimal'],
    ['Classic', 'Classic'],
    ['Streetwear', 'Streetwear'],
    ['SmartCasual', 'Smart Casual'],
    ['Traditional', 'Traditional'],
    ['Elegant', 'Elegant'],
    ['Sporty', 'Sporty'],
    ['Boho', 'Boho'],
  ] as const,
  'Unknown style tag',
);

export const stylePreferenceMap = biMap(
  [
    ['Minimal', 'Minimal'],
    ['Classic', 'Classic'],
    ['Streetwear', 'Streetwear'],
    ['SmartCasual', 'Smart Casual'],
    ['Traditional', 'Traditional'],
    ['Elegant', 'Elegant'],
    ['Sporty', 'Sporty'],
  ] as const,
  'Unknown style preference',
);

export const lifeCycleActionMap = biMap(
  [
    ['REUSE', 'Reuse'],
    ['REPAIR', 'Repair'],
    ['DONATE', 'Donate'],
    ['EXCHANGE', 'Exchange'],
    ['RESELL', 'Resell'],
    ['UPCYCLE', 'Upcycle'],
    ['RECYCLE', 'Recycle'],
    ['NEEDS_REVIEW', 'Needs Manual Review'],
  ] as const,
  'Unknown lifecycle action',
);

export const lifeCycleStatusMap = biMap(
  [
    ['IN_WARDROBE', 'In wardrobe'],
    ['NEEDS_REPAIR', 'Needs repair'],
    ['LISTED', 'Listed'],
    ['DONATED', 'Donated'],
    ['EXCHANGED', 'Exchanged'],
    ['RESOLD', 'Resold'],
    ['RECYCLED', 'Recycled'],
  ] as const,
  'Unknown lifecycle status',
);

export const occasionMap = biMap(
  [
    ['Casual', 'Casual'],
    ['Office', 'Office'],
    ['University', 'University'],
    ['Party', 'Party'],
    ['Formal', 'Formal'],
    ['Travel', 'Travel'],
    ['Exercise', 'Exercise'],
    ['Other', 'Other'],
  ] as const,
  'Unknown occasion',
);

export const weatherMap = biMap(
  [
    ['Hot', 'Hot'],
    ['Cold', 'Cold'],
    ['Rainy', 'Rainy'],
    ['Mild', 'Mild'],
    ['NotSpecified', 'Not Specified'],
  ] as const,
  'Unknown weather preference',
);

export const colorPreferenceMap = biMap(
  [
    ['Neutral', 'Neutral'],
    ['Bright', 'Bright'],
    ['Dark', 'Dark'],
    ['Pastel', 'Pastel'],
    ['NoPreference', 'No Preference'],
  ] as const,
  'Unknown colour preference',
);

export const listingTypeMap = biMap(
  [
    ['EXCHANGE', 'Exchange'],
    ['DONATION', 'Donation'],
    ['RESALE', 'Sale'],
    ['REPAIR_UPCYCLING', 'Repair'],
  ] as const,
  'Unknown listing type',
);

export const listingStatusMap = biMap(
  [
    ['ACTIVE', 'Active'],
    ['PENDING', 'Pending'],
    ['COMPLETED', 'Completed'],
    ['INACTIVE', 'Inactive'],
  ] as const,
  'Unknown listing status',
);

export const requestTypeMap = biMap(
  [
    ['EXCHANGE', 'Exchange'],
    ['DONATION', 'Donation'],
    ['RESALE_INTEREST', 'Resale Interest'],
    ['REPAIR_SERVICE', 'Repair Service'],
  ] as const,
  'Unknown request type',
);

export const requestStatusMap = biMap(
  [
    ['PENDING', 'Pending'],
    ['ACCEPTED', 'Accepted'],
    ['REJECTED', 'Rejected'],
    ['CANCELLED', 'Cancelled'],
    ['COMPLETED', 'Completed'],
  ] as const,
  'Unknown request status',
);

export const transactionStatusMap = biMap(
  [
    ['ACTIVE', 'Active'],
    ['COMPLETED', 'Completed'],
    ['CANCELLED', 'Cancelled'],
  ] as const,
  'Unknown transaction status',
);

export const deliveryStatusMap = biMap(
  [
    ['DUE', 'Due'],
    ['DISPATCHED', 'Dispatched'],
    ['DELIVERED', 'Delivered'],
    ['RETURNED', 'Returned'],
    ['CANCELLED', 'Cancelled'],
  ] as const,
  'Unknown delivery status',
);

export const activityTypeMap = biMap(
  [
    ['CLOTHING_REUSED', 'Clothing reused'],
    ['CLOTHING_REPAIRED', 'Clothing repaired'],
    ['CLOTHING_DONATED', 'Clothing donated'],
    ['EXCHANGE_COMPLETED', 'Exchange completed'],
    ['RESALE_COMPLETED', 'Resale completed'],
    ['CLOTHING_UPCYCLED', 'Clothing upcycled'],
    ['CLOTHING_RECYCLED', 'Clothing recycled'],
    ['OUTFIT_SAVED', 'Outfit saved'],
    ['CLOTHING_ANALYSED', 'Clothing analysed'],
  ] as const,
  'Unknown activity type',
);

export const notificationTypeMap = biMap(
  [
    ['REQUEST_RECEIVED', 'request-received'],
    ['REQUEST_STATUS', 'request-status'],
    ['LISTING', 'listing'],
    ['ANALYSIS', 'analysis'],
    ['OUTFIT', 'outfit'],
    ['SUSTAINABILITY', 'sustainability'],
    ['SYSTEM', 'system'],
  ] as const,
  'Unknown notification type',
);

export const analysisSourceToApi = (source: AnalysisSource): 'demo' | 'backend' =>
  source === 'OPENAI' ? 'backend' : 'demo';

/** Request type implied by a listing type — used when a request is created. */
export const requestTypeForListing = (listingType: PrismaListingType): PrismaRequestType => {
  switch (listingType) {
    case 'EXCHANGE':
      return 'EXCHANGE';
    case 'DONATION':
      return 'DONATION';
    case 'RESALE':
      return 'RESALE_INTEREST';
    case 'REPAIR_UPCYCLING':
      return 'REPAIR_SERVICE';
  }
};

/** Activity type created when a transaction of this type is completed. */
export const activityTypeForRequest = (
  requestType: PrismaRequestType,
): PrismaActivityType => {
  switch (requestType) {
    case 'EXCHANGE':
      return 'EXCHANGE_COMPLETED';
    case 'DONATION':
      return 'CLOTHING_DONATED';
    case 'RESALE_INTEREST':
      return 'RESALE_COMPLETED';
    case 'REPAIR_SERVICE':
      return 'CLOTHING_REPAIRED';
  }
};
