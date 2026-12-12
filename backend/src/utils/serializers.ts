/**
 * Prisma row → API contract (the shapes in the frontend's `src/types/index.ts`).
 *
 * Every read path funnels through these functions so a database column rename
 * can never change the JSON the React app consumes.
 */
import type {
  AppNotification as PrismaNotification,
  ClothingAnalysis as PrismaAnalysis,
  ClothingItem as PrismaClothingItem,
  MarketplaceListing as PrismaListing,
  MarketplaceRequest as PrismaRequest,
  SavedOutfit as PrismaSavedOutfit,
  SustainabilityActivity as PrismaActivity,
  User as PrismaUser,
  WearEvent as PrismaWearEvent,
} from '@prisma/client';
import type {
  Achievement,
  ActivityType,
  AppNotification,
  CircularTransaction,
  ClothingAnalysis,
  ClothingAnalysisObservation,
  ClothingItem,
  LifeCycleAction,
  MarketplaceListing,
  Delivery,
  MarketplaceRequest,
  Outfit,
  SustainabilityActivity,
  User,
  UserPreferences,
} from '../types/api';
import {
  activityTypeMap,
  analysisSourceToApi,
  categoryMap,
  colorFamilyMap,
  conditionMap,
  lifeCycleActionMap,
  lifeCycleStatusMap,
  listingStatusMap,
  listingTypeMap,
  deliveryStatusMap,
  notificationTypeMap,
  occasionMap,
  patternMap,
  requestStatusMap,
  requestTypeMap,
  stylePreferenceMap,
  styleTagMap,
  transactionStatusMap,
} from './enums';

const iso = (date: Date | null | undefined) => (date ? date.toISOString() : null);

export function serializeUser(user: PrismaUser): User {
  const preferences: UserPreferences = {
    fashionInterests: user.fashionInterests,
    preferredCategories: user.preferredCategories.map((c) => categoryMap.toApi(c)),
    preferredStyles: user.preferredStyles.map((s) => stylePreferenceMap.toApi(s)),
    sustainabilityInterests: user.sustainabilityInterests,
    climate: user.climate,
    onboardingComplete: user.onboardingComplete,
    notifications: {
      requests: user.notifyRequests,
      listings: user.notifyListings,
      sustainability: user.notifySustainability,
      productUpdates: user.notifyProductUpdates,
      emailDigest: user.notifyEmailDigest,
    },
  };

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl ?? undefined,
    location: user.location,
    bio: user.bio ?? undefined,
    joinedAt: user.createdAt.toISOString(),
    preferences,
    isDemoAccount: user.isSeedAccount || undefined,
  };
}

/** Public view of another user (marketplace seller / request participant). */
export function serializePublicProfile(user: {
  id: string;
  name: string;
  avatarUrl: string | null;
  location: string;
  createdAt: Date;
}): { id: string; name: string; avatarUrl?: string; location: string; joinedAt: string } {
  return {
    id: user.id,
    name: user.name,
    avatarUrl: user.avatarUrl ?? undefined,
    location: user.location,
    joinedAt: user.createdAt.toISOString(),
  };
}

type AnalysisRow = PrismaAnalysis;

export function serializeAnalysis(row: AnalysisRow): ClothingAnalysis {
  const observations = Array.isArray(row.visibleIssues)
    ? (row.visibleIssues as unknown as ClothingAnalysisObservation[])
    : [];

  return {
    id: row.id,
    category: categoryMap.toApi(row.detectedCategory),
    color: row.detectedColor,
    colorFamily: colorFamilyMap.toApi(row.detectedColorFamily),
    pattern: patternMap.toApi(row.detectedPattern),
    style: styleTagMap.toApi(row.detectedStyle),
    material: row.possibleMaterial,
    condition: conditionMap.toApi(row.apparentCondition),
    confidence: (row.confidence as Record<string, number>) ?? {},
    observations,
    recommendation: lifeCycleActionMap.toApi(row.recommendedAction) as LifeCycleAction,
    explanation: row.recommendationReason,
    alternativeActions: row.alternativeActions.map((a) => lifeCycleActionMap.toApi(a) as LifeCycleAction),
    analysedAt: row.createdAt.toISOString(),
    source: analysisSourceToApi(row.source),
    engineLabel: row.engineLabel,
  };
}

export type ClothingItemWithRelations = PrismaClothingItem & {
  analyses?: AnalysisRow[];
  wearEvents?: PrismaWearEvent[];
};

export function serializeClothingItem(item: ClothingItemWithRelations): ClothingItem {
  const latestAnalysis = item.analyses?.[0];
  const wearEvents = item.wearEvents ?? [];

  return {
    id: item.id,
    ownerId: item.userId,
    name: item.name,
    category: categoryMap.toApi(item.category),
    color: item.color,
    colorFamily: colorFamilyMap.toApi(item.colorFamily),
    pattern: patternMap.toApi(item.pattern),
    style: item.style.map((s) => styleTagMap.toApi(s)),
    material: item.material ?? undefined,
    condition: conditionMap.toApi(item.condition),
    brand: item.brand ?? undefined,
    size: item.size ?? undefined,
    imageUrl: item.imageUrl,
    notes: item.notes ?? undefined,
    lifeCycleStatus: lifeCycleStatusMap.toApi(item.lifecycleStatus),
    analysis: latestAnalysis ? serializeAnalysis(latestAnalysis) : null,
    wearCount: wearEvents.length,
    lastWornAt: wearEvents[0] ? iso(wearEvents[0].wornAt) : null,
    addedAt: item.createdAt.toISOString(),
    isSeed: item.isSeed || undefined,
  };
}

export function serializeListing(
  listing: PrismaListing & {
    owner?: { id: string; name: string; avatarUrl: string | null; location: string; createdAt: Date } | null;
    _count?: { requests?: number };
  },
): MarketplaceListing {
  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    category: categoryMap.toApi(listing.category),
    condition: conditionMap.toApi(listing.condition),
    listingType: listingTypeMap.toApi(listing.listingType),
    size: listing.size ?? undefined,
    brand: listing.brand ?? undefined,
    images: listing.imageUrls,
    price: listing.price ? Number(listing.price) : null,
    currency: listing.currency,
    exchangePreference: listing.exchangePreference ?? undefined,
    donationNote: listing.donationNote ?? undefined,
    repairDetails: listing.repairServiceType
      ? {
          serviceType: listing.repairServiceType,
          turnaround: listing.repairTurnaround ?? '',
          includes: listing.repairIncludes,
        }
      : null,
    location: listing.location,
    sellerId: listing.ownerId,
    sellerName: listing.owner?.name ?? 'ReWear member',
    sellerAvatarUrl: listing.owner?.avatarUrl ?? undefined,
    status: listingStatusMap.toApi(listing.status),
    createdAt: listing.createdAt.toISOString(),
    wardrobeItemId: listing.clothingItemId,
    views: listing.views,
    isSeed: listing.isSeed || undefined,
  };
}

export type RequestWithRelations = PrismaRequest & {
  listing?: {
    id: string;
    title: string;
    imageUrls: string[];
    listingType: PrismaListing['listingType'];
  } | null;
  requester?: { id: string; name: string } | null;
  owner?: { id: string; name: string } | null;
};

export function serializeRequest(row: RequestWithRelations): MarketplaceRequest {
  const image = row.listing?.imageUrls?.[0] ?? '';
  return {
    id: row.id,
    listingId: row.listingId,
    listingTitle: row.listing?.title ?? 'Listing',
    listingImage: image,
    listingType: row.listing ? listingTypeMap.toApi(row.listing.listingType) : 'Exchange',
    type: requestTypeMap.toApi(row.requestType),
    requesterId: row.requesterId,
    requesterName: row.requester?.name ?? 'ReWear member',
    ownerId: row.ownerId,
    ownerName: row.owner?.name ?? 'ReWear member',
    message: row.message ?? undefined,
    offeredItemId: row.offeredItemId,
    offeredItemName: row.offeredItemName,
    offerPrice: row.offerPrice === null || row.offerPrice === undefined ? null : Number(row.offerPrice),
    createdAt: row.createdAt.toISOString(),
    respondedAt: iso(row.respondedAt),
    status: requestStatusMap.toApi(row.status),
    isSeed: row.isSeed || undefined,
  };
}

export function serializeTransaction(
  row: {
    id: string;
    requestId: string | null;
    listingId: string;
    ownerId: string;
    participantId: string;
    transactionType: PrismaRequest['requestType'];
    status: Parameters<typeof transactionStatusMap.toApi>[0];
    createdAt: Date;
    completedAt: Date | null;
    handoverMethod: string | null;
    isSeed: boolean;
    listing?: { title: string; imageUrls: string[] } | null;
    owner?: { name: string } | null;
    participant?: { name: string } | null;
    delivery?: DeliveryWithRelations | null;
  },
): CircularTransaction {
  return {
    id: row.id,
    requestId: row.requestId,
    listingId: row.listingId,
    listingTitle: row.listing?.title ?? 'Listing',
    listingImage: row.listing?.imageUrls?.[0] ?? '',
    type: requestTypeMap.toApi(row.transactionType),
    participantIds: [row.ownerId, row.participantId],
    participantNames: [row.owner?.name ?? '', row.participant?.name ?? ''].filter(Boolean),
    ownerId: row.ownerId,
    requesterId: row.participantId,
    status: transactionStatusMap.toApi(row.status),
    startedAt: row.createdAt.toISOString(),
    completedAt: iso(row.completedAt),
    handoverMethod: row.handoverMethod ?? undefined,
    delivery: row.delivery ? serializeDelivery(row.delivery) : null,
    isSeed: row.isSeed || undefined,
  };
}

export type DeliveryWithRelations = {
  id: string;
  transactionId: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  amount: unknown;
  currency: string;
  status: Parameters<typeof deliveryStatusMap.toApi>[0];
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  postcode: string | null;
  landmark: string | null;
  instructions: string | null;
  createdAt: Date;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  buyer?: { name: string } | null;
  seller?: { name: string } | null;
};

export function serializeDelivery(row: DeliveryWithRelations): Delivery {
  return {
    id: row.id,
    transactionId: row.transactionId,
    listingId: row.listingId,
    buyerId: row.buyerId,
    buyerName: row.buyer?.name,
    sellerId: row.sellerId,
    sellerName: row.seller?.name,
    amount: Number(row.amount),
    currency: row.currency,
    status: deliveryStatusMap.toApi(row.status),
    recipientName: row.recipientName,
    phone: row.phone,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2 ?? undefined,
    city: row.city,
    postcode: row.postcode ?? undefined,
    landmark: row.landmark ?? undefined,
    instructions: row.instructions ?? undefined,
    createdAt: row.createdAt.toISOString(),
    deliveredAt: iso(row.deliveredAt),
    cancelledAt: iso(row.cancelledAt),
  };
}

export function serializeOutfit(
  outfit: PrismaSavedOutfit & {
    items?: { clothingItemId: string }[];
  },
): Outfit {
  return {
    id: outfit.id,
    ownerId: outfit.userId,
    name: outfit.name,
    itemIds: (outfit.items ?? []).map((item) => item.clothingItemId),
    occasion: occasionMap.toApi(outfit.occasion),
    style: stylePreferenceMap.toApi(outfit.style),
    description: outfit.description,
    stylingTips: outfit.stylingTips,
    sustainabilityReason: outfit.recommendationReason,
    savedAt: outfit.createdAt.toISOString(),
    preferences: {
      occasion: occasionMap.toApi(outfit.occasion),
      style: stylePreferenceMap.toApi(outfit.style),
      weather: 'Not Specified',
      colorPreference: 'No Preference',
      comfortPriority: false,
      useUnderusedItems: false,
      avoidColors: [],
      itemIds: (outfit.items ?? []).map((item) => item.clothingItemId),
    },
    source: analysisSourceToApi(outfit.source),
    isSeed: outfit.isSeed || undefined,
  } as Outfit;
}

export function serializeActivity(
  row: PrismaActivity & { clothingItem?: { name: string } | null },
): SustainabilityActivity {
  return {
    id: row.id,
    ownerId: row.userId,
    type: activityTypeMap.toApi(row.activityType) as ActivityType,
    itemId: row.clothingItemId,
    itemName: row.clothingItem?.name ?? null,
    date: row.activityDate.toISOString(),
    status: row.status === 'COMPLETED' ? 'Completed' : 'Logged',
    details: row.description,
    origin: row.isSeed ? 'seeded demo' : 'user activity',
  };
}

export function serializeNotification(row: PrismaNotification): AppNotification {
  return {
    id: row.id,
    ownerId: row.userId,
    type: notificationTypeMap.toApi(row.type) as AppNotification['type'],
    title: row.title,
    message: row.message,
    createdAt: row.createdAt.toISOString(),
    read: row.isRead,
    href: row.href ?? undefined,
    isSeed: row.isSeed || undefined,
  };
}

export function serializeAchievement(achievement: Achievement): Achievement {
  return achievement;
}
