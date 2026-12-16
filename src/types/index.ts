/**
 * ReWear domain types.
 *
 * These interfaces are the single contract between the UI, the service layer
 * and any future Node/Express backend. The demo adapter and the REST adapter
 * both return the exact same shapes, so pages never branch on the data source.
 */

/* -------------------------------------------------------------------------- */
/*                                   Shared                                   */
/* -------------------------------------------------------------------------- */

export type ISODate = string;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ID = string;

/* -------------------------------------------------------------------------- */
/*                              Clothing taxonomy                             */
/* -------------------------------------------------------------------------- */

export const CLOTHING_CATEGORIES = [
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
export type ClothingCategory = (typeof CLOTHING_CATEGORIES)[number];

export const CONDITIONS = ['New with tags', 'Excellent', 'Good', 'Fair', 'Worn'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const COLOR_FAMILIES = [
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
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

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
export type Pattern = (typeof PATTERNS)[number];

export const STYLE_TAGS = [
  'Minimal',
  'Classic',
  'Streetwear',
  'Smart Casual',
  'Traditional',
  'Elegant',
  'Sporty',
  'Boho',
] as const;
export type StyleTag = (typeof STYLE_TAGS)[number];

export const LIFE_CYCLE_ACTIONS = [
  'Reuse',
  'Repair',
  'Donate',
  'Exchange',
  'Resell',
  'Upcycle',
  'Recycle',
  'Needs Manual Review',
] as const;
export type LifeCycleAction = (typeof LIFE_CYCLE_ACTIONS)[number];

export const LIFE_CYCLE_STATUSES = [
  'In wardrobe',
  'Needs repair',
  'Listed',
  'Donated',
  'Exchanged',
  'Resold',
  'Recycled',
] as const;
export type LifeCycleStatus = (typeof LIFE_CYCLE_STATUSES)[number];

/**
 * Statuses that mean the garment has left the wardrobe — given away, sold, swapped or recycled.
 *
 * These rows are kept (they carry history, activities and the score) but they are no longer garments
 * the user owns, so they do not belong in the active wardrobe list.
 */
export const DEPARTED_LIFE_CYCLE_STATUSES: LifeCycleStatus[] = [
  'Donated',
  'Exchanged',
  'Resold',
  'Recycled',
];

/** Statuses that mean the garment is still here. */
export const CURRENT_LIFE_CYCLE_STATUSES: LifeCycleStatus[] = LIFE_CYCLE_STATUSES.filter(
  (status) => !DEPARTED_LIFE_CYCLE_STATUSES.includes(status),
);

export function hasDeparted(status: LifeCycleStatus): boolean {
  return DEPARTED_LIFE_CYCLE_STATUSES.includes(status);
}

/* -------------------------------------------------------------------------- */
/*                                   Wardrobe                                 */
/* -------------------------------------------------------------------------- */

export interface ClothingAnalysisObservation {
  /** Short label, e.g. "Light pilling on the sleeves". */
  label: string;
  /** How visible / actionable the observation is. */
  severity: 'none' | 'minor' | 'moderate' | 'notable';
  detail: string;
  /** 0-1 confidence reported by the analysis engine. */
  confidence: number;
}

export interface ClothingAnalysis {
  id: ID;
  category: ClothingCategory;
  color: string;
  colorFamily: ColorFamily;
  pattern: Pattern;
  style: StyleTag;
  material: string;
  condition: Condition;
  /** Per-field confidence, 0-1. Surfaced in the UI so users can judge results. */
  confidence: Record<string, number>;
  observations: ClothingAnalysisObservation[];
  recommendation: LifeCycleAction;
  explanation: string;
  alternativeActions: LifeCycleAction[];
  analysedAt: ISODate;
  /**
   * Where the result came from. `demo` means a clearly-labelled sample
   * heuristic engine — never presented to the user as a real AI call.
   */
  source: 'demo' | 'backend';
  engineLabel: string;
}

export interface ClothingItem {
  id: ID;
  ownerId: ID;
  name: string;
  category: ClothingCategory;
  color: string;
  colorFamily: ColorFamily;
  pattern: Pattern;
  style: StyleTag[];
  material?: string;
  condition: Condition;
  brand?: string;
  size?: string;
  imageUrl: string;
  notes?: string;
  lifeCycleStatus: LifeCycleStatus;
  analysis?: ClothingAnalysis | null;
  wearCount: number;
  lastWornAt?: ISODate | null;
  addedAt: ISODate;
  /** True for rows that ship with the demo seed — always labelled in the UI. */
  isSeed?: boolean;
}

export type WardrobeSort = 'recent' | 'name' | 'oldest' | 'most-worn' | 'least-worn';

export interface WardrobeFilters {
  search?: string;
  categories?: ClothingCategory[];
  colorFamilies?: ColorFamily[];
  conditions?: Condition[];
  lifeCycleStatuses?: LifeCycleStatus[];
  sort?: WardrobeSort;
}

/* -------------------------------------------------------------------------- */
/*                                   Outfits                                  */
/* -------------------------------------------------------------------------- */

export const OCCASIONS = [
  'Casual',
  'Office',
  'University',
  'Party',
  'Formal',
  'Travel',
  'Exercise',
  'Other',
] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const STYLE_PREFERENCES = [
  'Minimal',
  'Classic',
  'Streetwear',
  'Smart Casual',
  'Traditional',
  'Elegant',
  'Sporty',
] as const;
export type StylePreference = (typeof STYLE_PREFERENCES)[number];

export const WEATHER_OPTIONS = ['Hot', 'Cold', 'Rainy', 'Mild', 'Not Specified'] as const;
export type WeatherPreference = (typeof WEATHER_OPTIONS)[number];

export const COLOR_PREFERENCES = ['Neutral', 'Bright', 'Dark', 'Pastel', 'No Preference'] as const;
export type ColorPreference = (typeof COLOR_PREFERENCES)[number];

/**
 * A garment the user is considering but has not saved — typically a fresh analysis, or something
 * they are thinking of buying or accepting in an exchange.
 *
 * It takes part in a recommendation exactly like a wardrobe item, under an id prefixed `pending:`,
 * so the outfits are real. What it can never do is be saved into an outfit, because a saved outfit
 * is only meaningful if it points at garments the user actually owns.
 */
export const PENDING_ITEM_PREFIX = 'pending:';

export type OutfitCandidate = {
  id: ID;
  name: string;
  category: ClothingCategory;
  colorFamily: ColorFamily;
  style: StylePreference[];
  condition: Condition;
  imageUrl?: string;
  /** Where it came from, so the UI can label it honestly. */
  origin?: 'analysis' | 'manual';
};

export const isPendingItemId = (id: string) => id.startsWith(PENDING_ITEM_PREFIX);

export interface OutfitPreferences {
  occasion: Occasion;
  style: StylePreference;
  weather: WeatherPreference;
  colorPreference: ColorPreference;
  comfortPriority: boolean;
  useUnderusedItems: boolean;
  avoidColors: ColorFamily[];
  /** Wardrobe item ids the user explicitly selected for this generation (may include `pending:`). */
  itemIds: ID[];
  /**
   * Garments that are not in the wardrobe yet — an analysed item the user has not saved. They join
   * the pool for this request only.
   */
  extraItems?: OutfitCandidate[];
  notes?: string;
}

export interface Outfit {
  id: ID;
  ownerId: ID;
  name: string;
  /** Every id is validated against the owner's wardrobe before rendering. */
  itemIds: ID[];
  occasion: Occasion;
  style: StylePreference;
  description: string;
  stylingTips: string[];
  sustainabilityReason: string;
  savedAt: ISODate;
  preferences: OutfitPreferences;
  source: 'demo' | 'backend';
  isSeed?: boolean;
}

/* -------------------------------------------------------------------------- */
/*                                 Marketplace                                */
/* -------------------------------------------------------------------------- */

export const LISTING_TYPES = ['Exchange', 'Donation', 'Sale', 'Repair'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const LISTING_STATUSES = ['Active', 'Pending', 'Completed', 'Inactive'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export interface RepairDetails {
  serviceType: string;
  turnaround: string;
  includes: string[];
}

export interface MarketplaceListing {
  id: ID;
  title: string;
  description: string;
  category: ClothingCategory;
  condition: Condition;
  listingType: ListingType;
  size?: string;
  brand?: string;
  images: string[];
  /** Only meaningful for sale listings. */
  price?: number | null;
  currency?: string;
  exchangePreference?: string;
  donationNote?: string;
  repairDetails?: RepairDetails | null;
  location: string;
  sellerId: ID;
  sellerName: string;
  sellerRating?: number;
  sellerAvatarUrl?: string;
  status: ListingStatus;
  createdAt: ISODate;
  /** Set when the listing was created from a wardrobe item. */
  wardrobeItemId?: ID | null;
  views: number;
  isSeed?: boolean;
}

export type MarketplaceSort = 'newest' | 'oldest' | 'price-low' | 'price-high' | 'condition';

export interface MarketplaceFilters {
  search?: string;
  categories?: ClothingCategory[];
  conditions?: Condition[];
  listingTypes?: ListingType[];
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: MarketplaceSort;
  status?: ListingStatus;
  sellerId?: ID;
}

/* -------------------------------------------------------------------------- */
/*                            Requests & transactions                         */
/* -------------------------------------------------------------------------- */

export const REQUEST_TYPES = ['Exchange', 'Donation', 'Resale Interest', 'Repair Service'] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const REQUEST_STATUSES = ['Pending', 'Accepted', 'Rejected', 'Cancelled', 'Completed'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface MarketplaceRequest {
  id: ID;
  listingId: ID;
  listingTitle: string;
  listingImage: string;
  listingType: ListingType;
  type: RequestType;
  requesterId: ID;
  requesterName: string;
  ownerId: ID;
  ownerName: string;
  message?: string;
  /** Item the requester offers in return, for exchange requests. */
  offeredItemId?: ID | null;
  offeredItemName?: string | null;
  /** A buyer's offer on a sale; empty means the asking price applies. */
  offerPrice?: number | null;
  createdAt: ISODate;
  respondedAt?: ISODate | null;
  status: RequestStatus;
  isSeed?: boolean;
}

export const TRANSACTION_STATUSES = ['Active', 'Completed', 'Cancelled'] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export interface CircularTransaction {
  id: ID;
  requestId?: ID | null;
  listingId: ID;
  listingTitle: string;
  listingImage: string;
  type: RequestType;
  /** Every participant, including the current user. */
  participantIds: ID[];
  participantNames: string[];
  ownerId: ID;
  requesterId: ID;
  status: TransactionStatus;
  startedAt: ISODate;
  completedAt?: ISODate | null;
  handoverMethod?: string;
  /** The cash-on-delivery order, when this was a sale. */
  delivery?: Delivery | null;
  isSeed?: boolean;
}

/* -------------------------------------------------------------------------- */
/*                                 Deliveries                                 */
/* -------------------------------------------------------------------------- */

export const DELIVERY_STATUSES = ['Due', 'Dispatched', 'Delivered', 'Returned', 'Cancelled'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

/** Everything a courier needs. Free text, because that is what a real address is. */
export interface DeliveryAddress {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postcode?: string;
  landmark?: string;
  instructions?: string;
}

export interface Delivery extends DeliveryAddress {
  id: ID;
  transactionId: ID;
  listingId: ID;
  buyerId: ID;
  buyerName?: string;
  sellerId: ID;
  sellerName?: string;
  /** Cash to collect when the order arrives. */
  amount: number;
  currency: string;
  status: DeliveryStatus;
  createdAt: ISODate;
  dispatchedAt?: ISODate | null;
  deliveredAt?: ISODate | null;
  cancelledAt?: ISODate | null;
  isSeed?: boolean;
}

export interface DeliverySummary {
  collected: number;
  collectedCount: number;
  due: number;
  dueCount: number;
  currency: string;
}

/* -------------------------------------------------------------------------- */
/*                                Sustainability                              */
/* -------------------------------------------------------------------------- */

export const ACTIVITY_TYPES = [
  'Clothing reused',
  'Clothing repaired',
  'Clothing donated',
  'Exchange completed',
  'Resale completed',
  'Clothing upcycled',
  'Clothing recycled',
  'Outfit saved',
  'Clothing analysed',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Activity types that count toward the circular-activity score. */
export const CIRCULAR_ACTIVITY_TYPES: ActivityType[] = [
  'Clothing reused',
  'Clothing repaired',
  'Clothing donated',
  'Exchange completed',
  'Resale completed',
  'Clothing upcycled',
  'Clothing recycled',
];

export interface SustainabilityActivity {
  id: ID;
  ownerId: ID;
  type: ActivityType;
  itemId?: ID | null;
  itemName?: string | null;
  date: ISODate;
  status: 'Completed' | 'Logged';
  details: string;
  /** Where the record came from, for transparent audit of demo data. */
  origin: 'seeded demo' | 'user activity';
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  /** Activity types / counts that unlock the achievement. */
  requirement: { activityType?: ActivityType; count: number; label: string };
  progress: number;
  target: number;
  unlocked: boolean;
  unlockedAt?: ISODate | null;
}

export interface SustainabilitySummary {
  reused: number;
  repaired: number;
  donated: number;
  exchanges: number;
  resales: number;
  upcycled: number;
  recycled: number;
  totalCircular: number;
  itemsSavedFromWaste: number;
  monthly: { month: string; circular: number; outfits: number; analyses: number }[];
  distribution: { type: ActivityType; value: number }[];
  score: SustainabilityScore;
  achievements: Achievement[];
  wardrobeUsage: { label: string; worn: number; never: number }[];
}

export interface SustainabilityScore {
  score: number;
  maxScore: number;
  level: {
    name: string;
    index: number;
    /** Points needed to reach this level — the bar's left-hand end. */
    threshold: number;
    next?: { name: string; threshold: number } | null;
  };
  breakdown: { label: string; points: number; detail: string }[];
  disclaimer: string;
}

/* -------------------------------------------------------------------------- */
/*                                Notifications                               */
/* -------------------------------------------------------------------------- */

export type NotificationType =
  | 'request-received'
  | 'request-status'
  | 'listing'
  | 'analysis'
  | 'outfit'
  | 'sustainability'
  | 'system';

export interface AppNotification {
  id: ID;
  ownerId: ID;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: ISODate;
  read: boolean;
  href?: string;
  isSeed?: boolean;
}

/* -------------------------------------------------------------------------- */
/*                                    Users                                   */
/* -------------------------------------------------------------------------- */

export interface NotificationPreferences {
  requests: boolean;
  listings: boolean;
  sustainability: boolean;
  productUpdates: boolean;
  emailDigest: boolean;
}

export interface UserPreferences {
  fashionInterests: string[];
  preferredCategories: ClothingCategory[];
  preferredStyles: StylePreference[];
  sustainabilityInterests: string[];
  climate: string;
  onboardingComplete: boolean;
  notifications: NotificationPreferences;
}

export interface User {
  id: ID;
  name: string;
  email: string;
  avatarUrl?: string;
  location: string;
  bio?: string;
  joinedAt: ISODate;
  preferences: UserPreferences;
  /** Marks accounts created by the demo seed rather than a real sign-up. */
  isDemoAccount?: boolean;
}

export interface AuthSession {
  userId: ID;
  mode: 'demo' | 'api';
  /** Set only in demo mode so the UI can be explicit about it. */
  startedAt: ISODate;
}

/* -------------------------------------------------------------------------- */
/*                             Persisted demo store                           */
/* -------------------------------------------------------------------------- */

export interface DemoDatabase {
  version: number;
  users: User[];
  wardrobe: ClothingItem[];
  outfits: Outfit[];
  listings: MarketplaceListing[];
  requests: MarketplaceRequest[];
  transactions: CircularTransaction[];
  deliveries: Delivery[];
  activities: SustainabilityActivity[];
  notifications: AppNotification[];
}

/* -------------------------------------------------------------------------- */
/*                                 API helpers                                */
/* -------------------------------------------------------------------------- */

export interface ServiceMeta {
  /** Which adapter produced this response. */
  source: 'demo' | 'backend';
  /** Human readable engine label for AI responses. */
  engine?: string;
}

export interface ClothingAnalysisResponse extends ServiceMeta {
  analysis: ClothingAnalysis;
}

export interface OutfitRecommendationResponse extends ServiceMeta {
  outfits: OutfitRecommendation[];
  rejectedItemIds: ID[];
}

export interface OutfitRecommendation {
  id: string;
  name: string;
  itemIds: ID[];
  occasion: Occasion;
  style: StylePreference;
  description: string;
  stylingTips: string[];
  sustainabilityReason: string;
}
