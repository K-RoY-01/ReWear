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
import { onePerSlot } from '../ai/outfit-slots';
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
  /*
   * Only garments the user still has. This query had no status filter at all, so pieces that had been
   * exchanged, donated or sold were offered back as outfit options — suggesting a garment the user
   * gave away last week.
   */
  const owned = await prisma.clothingItem.findMany({
    where: { userId: input.userId, lifecycleStatus: { in: ['IN_WARDROBE', 'NEEDS_REPAIR', 'LISTED'] } },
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

  /*
   * A garment the user just analysed but has not saved yet. It is not owned, so it cannot be
   * "validated against the wardrobe" — but "would this go with what I already own?" is exactly the
   * question the analyzer puts in someone's head, so it is allowed into this one request under a
   * `pending:` id and nowhere else.
   */
  const pending = (input.preferences.extraItems ?? []).map((candidate) => ({
    id: candidate.id,
    name: candidate.name,
    category: categoryMap.toDb(candidate.category),
    colorFamily: colorFamilyMap.toDb(candidate.colorFamily),
    style: candidate.style,
    condition: conditionMap.toDb(candidate.condition),
    _count: { wearEvents: 0 },
  }));

  if (pending.some((item) => !item.id.startsWith('pending:'))) {
    throw badRequest('Preview garments must be identified with a pending id.');
  }

  if (owned.length < 2 && pending.length === 0) {
    throw badRequest(
      'Add at least two items to your wardrobe before generating outfits — recommendations are built only from clothes you own.',
    );
  }

  // Both real wardrobe items and preview garments can be selected; anything else is not styled.
  const selectable = [...pending, ...owned];
  const selectableIds = new Set(selectable.map((item) => item.id));
  const categoryById = new Map(selectable.map((item) => [item.id, item.category]));

  /*
   * Repair, don't reject: if a model puts two bottoms in one outfit, the look is still usable once the
   * second one is dropped. Hand-picked garments keep their slot, so the repair can never remove the
   * piece the user pointed at.
   */
  const keepOnePerSlot = (ids: string[], preferIds: string[]): string[] =>
    onePerSlot(
      ids.map((id) => ({ id, category: categoryById.get(id) ?? 'Others' })),
      preferIds,
    ).map((entry) => entry.id);

  const requested = input.preferences.itemIds ?? [];
  const invalidRequested = requested.filter((id) => !selectableIds.has(id));
  if (invalidRequested.length > 0) {
    throw badRequest(
      'Some selected items have left your wardrobe, so they cannot be styled. Refresh the page and choose again.',
      { invalidRequested },
    );
  }

  /*
   * Every outfit must contain at least one selected item — including when exactly one is selected,
   * which used to have no effect at all (the whole wardrobe was used and the model was free to ignore
   * the choice). The rest of the wardrobe stays available as supporting pieces, so a single pick does
   * not produce a wardrobe of two.
   */
  const eligible = selectable;
  const mustInclude = selectable
    .filter((item) => requested.includes(item.id))
    .map((item) => ({ id: item.id, name: item.name }));

  /*
   * If ids were sent but none of them belong to this wardrobe, the selection cannot be applied — say
   * so in the log rather than silently returning outfits that ignore it. (Distinct from "no selection
   * at all", which is a normal request.)
   */
  if (requested.length > 0 && mustInclude.length === 0) {
    logger.warn(
      { requested, ownedCount: owned.length },
      'outfit request named items that are not in this wardrobe — selection ignored',
    );
  } else if (mustInclude.length > 0) {
    logger.info({ mustInclude: mustInclude.map((item) => item.name) }, 'outfit request is anchored');
  }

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
    mustInclude,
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
        mustIncludeIds: mustInclude.map((item) => item.id),
      });
    }
  } else {
    rawOutfits = runFallbackOutfits({
      occasion: input.preferences.occasion,
      style: input.preferences.style,
      useUnderusedItems: input.preferences.useUnderusedItems,
      wardrobe: wardrobeForPrompt,
      mustIncludeIds: mustInclude.map((item) => item.id),
    });
  }

  /**
   * Validation gate: keep only ids the user owns (or a preview garment they explicitly sent), drop
   * outfits that fall below two valid items, and de-duplicate combinations. Nothing the model
   * invented can reach a response.
   */
  const seen = new Set<string>();
  const outfits: OutfitRecommendation[] = [];

  for (const outfit of rawOutfits) {
    const ownedIds = outfit.itemIds.filter((id) => selectableIds.has(id));
    const invalid = outfit.itemIds.filter((id) => !selectableIds.has(id));
    rejectedItemIds = [...new Set([...rejectedItemIds, ...invalid])];

    const validIds = keepOnePerSlot(ownedIds, mustInclude.map((item) => item.id));

    if (validIds.length < 2) continue;

    // The model is asked to include a selected item; this is where we refuse if it did not.
    if (mustInclude.length > 0 && !validIds.some((id) => mustInclude.some((item) => item.id === id))) {
      continue;
    }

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

  /*
   * If the model ignored the selection, rebuild locally rather than returning nothing or returning
   * outfits that quietly exclude what the user asked for.
   */
  if (outfits.length === 0 && mustInclude.length > 0) {
    const anchored = runFallbackOutfits({
      occasion: input.preferences.occasion,
      style: input.preferences.style,
      useUnderusedItems: input.preferences.useUnderusedItems,
      wardrobe: wardrobeForPrompt,
      mustIncludeIds: mustInclude.map((item) => item.id),
    });

    for (const outfit of anchored) {
      const validIds = keepOnePerSlot(
        outfit.itemIds.filter((id) => selectableIds.has(id)),
        mustInclude.map((item) => item.id),
      );
      if (validIds.length < 2) continue;
      outfits.push({
        id: `rec_${outfits.length + 1}_${Date.now()}`,
        name: outfit.name,
        itemIds: validIds,
        occasion: input.preferences.occasion as OutfitRecommendation['occasion'],
        style: input.preferences.style as OutfitRecommendation['style'],
        description: outfit.description,
        stylingTips: outfit.stylingTips,
        sustainabilityReason: outfit.reason,
      });
    }

    if (outfits.length > 0) {
      logger.warn(
        { requested },
        'AI outfits omitted the selected items — served selection-anchored outfits instead',
      );
    }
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
  /*
   * A saved outfit must point at real garments. Storing a `pending:` id would leave a look that
   * references nothing, so the preview has to be saved to the wardrobe first.
   */
  if (input.itemIds.some((id) => id.startsWith('pending:'))) {
    throw badRequest(
      'This look includes a garment that is not in your wardrobe yet. Save it to your wardrobe first, then save the outfit.',
    );
  }

  const unique = [...new Set(input.itemIds)];
  if (unique.length < 2) {
    throw badRequest('An outfit needs at least two wardrobe items.');
  }

  // Same rule as recommend(): a garment that has left the wardrobe cannot become a saved outfit.
  const owned = await prisma.clothingItem.findMany({
    where: {
      id: { in: unique },
      userId: input.userId,
      lifecycleStatus: { in: ['IN_WARDROBE', 'NEEDS_REPAIR', 'LISTED'] },
    },
    select: { id: true },
  });
  if (owned.length !== unique.length) {
    throw badRequest(
      'This outfit includes an item that has left your wardrobe. Generate a new combination.',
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
