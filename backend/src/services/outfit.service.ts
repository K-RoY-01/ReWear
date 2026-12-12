/**
 * AI Sustainable Outfit Recommender.
 *
 * The model only ever sees the authenticated user's own wardrobe and every id
 * it returns is validated against that set. Hallucinated ids are dropped and
 * reported back to the client instead of rendering phantom garments.
 */
import { prisma } from '../config/prisma';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { AppError, badRequest, notFound } from '../utils/errors';
import { extractJson, outfitResponseSchema } from '../ai/schemas';
import { OUTFIT_SYSTEM, buildOutfitPrompt } from '../ai/prompts';
import { requestTextCompletion } from '../integrations/openai.client';
import { FALLBACK_ENGINE_LABEL, runFallbackOutfits } from '../ai/fallback-engine';
import {
  categoryMap,
  colorFamilyMap,
  conditionMap,
  occasionMap,
  stylePreferenceMap,
} from '../utils/enums';
import { serializeOutfit } from '../utils/serializers';
import * as notificationService from './notification.service';
import type { OutfitPreferences, OutfitRecommendation, OutfitRecommendationResponse } from '../types/api';

export const OPENAI_ENGINE_LABEL = 'OpenAI outfit model — server-side analysis';

export interface RecommendInput {
  userId: string;
  preferences: OutfitPreferences;
}

export async function recommend(input: RecommendInput): Promise<OutfitRecommendationResponse> {
  const owned = await prisma.clothingItem.findMany({
    where: { userId: input.userId },
    select: {
      id: true,
      name: true,
      category: true,
      colorFamily: true,
      style: true,
      condition: true,
      _count: { select: { wearEvents: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (owned.length < 2) {
    throw badRequest(
      'Add at least two items to your wardrobe before generating outfits — recommendations are built only from clothes you own.',
    );
  }

  const ownedIds = new Set(owned.map((item) => item.id));

  // Explicitly requested items must belong to the user.
  const requested = input.preferences.itemIds ?? [];
  const invalidRequested = requested.filter((id) => !ownedIds.has(id));
  if (invalidRequested.length > 0) {
    throw badRequest('Some selected items are not in your wardrobe.', { invalidRequested });
  }

  const eligible =
    requested.length >= 2 ? owned.filter((item) => requested.includes(item.id)) : owned;

  const wardrobeForPrompt = eligible.map((item) => ({
    id: item.id,
    name: item.name,
    category: categoryMap.toApi(item.category),
    colorFamily: colorFamilyMap.toApi(item.colorFamily),
    style: item.style.map((s) => stylePreferenceMap.toApi(s as never)),
    condition: conditionMap.toApi(item.condition),
    wearCount: item._count.wearEvents,
  }));

  const promptInput = {
    occasion: input.preferences.occasion,
    style: input.preferences.style,
    weather: input.preferences.weather,
    colorPreference: input.preferences.colorPreference,
    comfortPriority: input.preferences.comfortPriority,
    useUnderusedItems: input.preferences.useUnderusedItems,
    avoidColors: input.preferences.avoidColors,
    notes: input.preferences.notes,
    wardrobe: wardrobeForPrompt,
  };

  let source: 'backend' | 'demo' = 'demo';
  let engine = FALLBACK_ENGINE_LABEL;
  let rawOutfits: { name: string; itemIds: string[]; occasion: string; style: string; description: string; stylingTips: string[]; reason: string }[] = [];
  let rejectedItemIds: string[] = [];

  if (config.ai.enabled) {
    try {
      const raw = await requestTextCompletion({
        systemPrompt: OUTFIT_SYSTEM,
        userPrompt: buildOutfitPrompt(promptInput),
      });
      const parsed = outfitResponseSchema.safeParse(extractJson(raw));
      if (!parsed.success) {
        logger.warn({ issues: parsed.error.issues }, 'AI outfit response failed validation');
        throw new Error('The AI service returned outfit data we could not validate.');
      }
      source = 'backend';
      engine = `${OPENAI_ENGINE_LABEL} (${config.ai.model})`;
      rawOutfits = parsed.data.outfits;
    } catch (error) {
      // Same rule as the analyzer: degrade only if configured to, and always
      // label the result with the real reason.
      logger.error({ err: error }, 'AI outfit recommendation failed');
      if (!config.ai.fallbackOnError) throw error;

      const reason =
        error instanceof AppError
          ? error.message.replace(/\.$/, '')
          : 'the provider did not respond';
      source = 'demo';
      engine = `${FALLBACK_ENGINE_LABEL} (live model unavailable: ${reason})`;
      rawOutfits = runFallbackOutfits({
        occasion: input.preferences.occasion,
        style: input.preferences.style,
        useUnderusedItems: input.preferences.useUnderusedItems,
        wardrobe: wardrobeForPrompt,
      });
    }
  } else {
    rawOutfits = runFallbackOutfits({
      occasion: input.preferences.occasion,
      style: input.preferences.style,
      useUnderusedItems: input.preferences.useUnderusedItems,
      wardrobe: wardrobeForPrompt,
    });
  }

  /**
   * Validation gate: keep only ids the user owns, drop outfits that fall below
   * two valid items, and de-duplicate combinations. Nothing the model invented
   * can reach a response.
   */
  const seen = new Set<string>();
  const outfits: OutfitRecommendation[] = [];

  for (const outfit of rawOutfits) {
    const validIds = outfit.itemIds.filter((id) => ownedIds.has(id));
    const invalid = outfit.itemIds.filter((id) => !ownedIds.has(id));
    rejectedItemIds = [...new Set([...rejectedItemIds, ...invalid])];

    if (validIds.length < 2) continue;

    const signature = [...validIds].sort().join('|');
    if (seen.has(signature)) continue;
    seen.add(signature);

    outfits.push({
      id: `rec_${outfits.length + 1}_${Date.now()}`,
      name: outfit.name,
      itemIds: validIds,
      occasion: (occasionMap.toApi(occasionMap.toDb(outfit.occasion)) ?? input.preferences.occasion) as OutfitRecommendation['occasion'],
      style: (stylePreferenceMap.toApi(stylePreferenceMap.toDb(outfit.style)) ??
        input.preferences.style) as OutfitRecommendation['style'],
      description: outfit.description,
      stylingTips: outfit.stylingTips,
      sustainabilityReason: outfit.reason,
    });
  }

  if (outfits.length === 0) {
    throw badRequest(
      'No valid outfit could be built from those items. Add a few more pieces — tops, bottoms and shoes — and try again.',
    );
  }

  // Audit trail: preferences + raw response + which ids were rejected.
  await prisma.outfitRecommendation.create({
    data: {
      userId: input.userId,
      occasion: occasionMap.toDb(input.preferences.occasion),
      stylePreference: stylePreferenceMap.toDb(input.preferences.style),
      weatherPreference: weatherOf(input.preferences.weather),
      colorPreference: colorOf(input.preferences.colorPreference),
      requestData: promptInput as unknown as object,
      responseData: { outfits: outfits, raw: rawOutfits } as unknown as object,
      rejectedItemIds,
      source: source === 'backend' ? 'OPENAI' : 'DEMO_FALLBACK',
      model: config.ai.enabled ? config.ai.model : null,
    },
  });

  return { outfits, rejectedItemIds, source, engine };
}

// Local helpers keep the enum coercion explicit rather than casting anywhere.
import {
  colorPreferenceMap,
  weatherMap,
} from '../utils/enums';
const weatherOf = (value: string) => weatherMap.toDb(value);
const colorOf = (value: string) => colorPreferenceMap.toDb(value);

export async function listSaved(userId: string) {
  const rows = await prisma.savedOutfit.findMany({
    where: { userId },
    include: { items: { select: { clothingItemId: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(serializeOutfit);
}

export async function getSaved(userId: string, id: string) {
  const row = await prisma.savedOutfit.findFirst({
    where: { id, userId },
    include: { items: { select: { clothingItemId: true } } },
  });
  if (!row) throw notFound('That saved outfit no longer exists.');
  return serializeOutfit(row);
}

export interface SaveOutfitInput {
  userId: string;
  name: string;
  itemIds: string[];
  occasion: string;
  style: string;
  description: string;
  stylingTips?: string[];
  reason: string;
  weather?: string;
  colorPreference?: string;
}

export async function save(input: SaveOutfitInput) {
  const unique = [...new Set(input.itemIds)];
  if (unique.length < 2) {
    throw badRequest('An outfit needs at least two wardrobe items.');
  }

  const owned = await prisma.clothingItem.findMany({
    where: { id: { in: unique }, userId: input.userId },
    select: { id: true },
  });
  if (owned.length !== unique.length) {
    throw badRequest(
      'This outfit no longer matches your wardrobe. Generate a new combination.',
    );
  }

  const signature = unique.sort().join('|');

  const existing = await prisma.savedOutfit.findMany({
    where: { userId: input.userId },
    include: { items: { select: { clothingItemId: true } } },
  });
  const duplicate = existing.find(
    (outfit) =>
      outfit.items
        .map((item) => item.clothingItemId)
        .sort()
        .join('|') === signature,
  );
  if (duplicate) return serializeOutfit(duplicate);

  const row = await prisma.$transaction(async (tx) => {
    const saved = await tx.savedOutfit.create({
      data: {
        userId: input.userId,
        name: input.name,
        occasion: occasionMap.toDb(input.occasion),
        style: stylePreferenceMap.toDb(input.style),
        description: input.description,
        recommendationReason: input.reason,
        stylingTips: input.stylingTips ?? [],
        weather: input.weather ? weatherMap.toDb(input.weather) : 'NotSpecified',
        colorPreference: input.colorPreference ? colorPreferenceMap.toDb(input.colorPreference) : 'NoPreference',
        source: 'OPENAI',
        items: { create: unique.map((id) => ({ clothingItemId: id })) },
      },
      include: { items: { select: { clothingItemId: true } } },
    });

    await notificationService.logActivity(tx, {
      userId: input.userId,
      activityType: 'OUTFIT_SAVED',
      description: `Saved the outfit “${input.name}” built from your wardrobe.`,
      dedupeKey: `outfit:${saved.id}`,
    });

    return saved;
  });

  return serializeOutfit(row);
}

export async function remove(userId: string, id: string) {
  const result = await prisma.savedOutfit.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw notFound('That saved outfit no longer exists.');
}

export async function history(userId: string, take = 20) {
  return prisma.outfitRecommendation.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      id: true,
      occasion: true,
      stylePreference: true,
      createdAt: true,
      rejectedItemIds: true,
      source: true,
    },
  });
}
