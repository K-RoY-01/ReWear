/**
 * Sustainable outfit recommendations.
 *
 * API mode  → POST {VITE_API_BASE_URL}/api/ai/recommend-outfits
 * Demo mode → rule-based recommender over the user's real wardrobe
 *
 * In both modes every returned item id is validated against the user's actual
 * wardrobe before it can reach the screen. Anything that does not exist is
 * dropped and reported, so the UI can never show a garment the user does not
 * own as though it were theirs.
 */
import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { runDemoOutfitRecommendations } from '@/mocks/heuristics';
import { currentUserId } from '@/services/session';
import { isPendingItemId } from '@/types';
import { onePerSlot } from '@/lib/outfit-slots';
import type {
  ClothingItem,
  Outfit,
  OutfitCandidate,
  OutfitPreferences,
  OutfitRecommendation,
  OutfitRecommendationResponse,
} from '@/types';

/**
 * The garments a recommendation may draw on.
 *
 * This must follow the same source as everything else: in API mode the demo
 * database is empty, so reading it here silently produced "no combination
 * available" without ever asking the server.
 */
async function loadOwnedWardrobe(): Promise<ClothingItem[]> {
  if (!config.isDemo) {
    return resolveAssetUrl(await apiClient.get<ClothingItem[]>(endpoints.wardrobe.list));
  }
  return writeDb((db) => db.wardrobe.filter((item) => item.ownerId === currentUserId()));
}

/**
 * Turns a garment that is not in the wardrobe into something the recommender can use.
 *
 * The recommender, the heuristic fallback and the response validator all work on wardrobe items, and
 * they should: there is exactly one shape to reason about. So a pending garment is dressed up as
 * one, marked `In wardrobe` for the duration of the request, and given an id that is clearly not a
 * real item (`pending:…`) so nothing downstream can mistake it for something owned.
 */
export function asWardrobeItem(candidate: OutfitCandidate): ClothingItem {
  return {
    id: candidate.id,
    ownerId: currentUserId() ?? 'pending',
    name: candidate.name,
    category: candidate.category,
    color: candidate.colorFamily,
    colorFamily: candidate.colorFamily,
    pattern: 'Solid',
    style: candidate.style,
    material: 'Not specified',
    condition: candidate.condition,
    imageUrl: candidate.imageUrl ?? '',
    wearCount: 0,
    lifeCycleStatus: 'In wardrobe',
    addedAt: nowIso(),
  } as ClothingItem;
}

export const outfitService = {
  async recommend(preferences: OutfitPreferences): Promise<OutfitRecommendationResponse> {
    const owned = await loadOwnedWardrobe();
    /*
     * An analysed garment the user has not saved is a legitimate thing to style — "would this go
     * with what I own?" is the question the analyzer raises. It joins the pool for this request
     * only; the wardrobe itself is untouched.
     */
    const pending = (preferences.extraItems ?? []).map(asWardrobeItem);
    const wardrobe = [...pending, ...owned];

    if (owned.length < 1) {
      return { outfits: [], rejectedItemIds: [], source: config.isDemo ? 'demo' : 'backend' };
    }
    if (owned.length < 2 && pending.length === 0) {
      return { outfits: [], rejectedItemIds: [], source: config.isDemo ? 'demo' : 'backend' };
    }

    /*
     * A selected id that is neither owned nor sent as a preview cannot be styled. The API refuses
     * this with a 400; demo mode used to ignore it and quietly return outfits that honoured
     * everything *except* the choice, which is the same silent override this feature exists to stop.
     */
    const poolIds = new Set(wardrobe.map((item) => item.id));
    const unknown = (preferences.itemIds ?? []).filter((id) => !poolIds.has(id));
    if (unknown.length > 0) {
      throw new Error(
        'Some selected items are no longer in your wardrobe. Refresh the page and choose again.',
      );
    }

    if (!config.isDemo) {
      const response = await apiClient.post<OutfitRecommendationResponse>(
        endpoints.ai.recommendOutfits,
        { preferences, wardrobe: wardrobe.map(({ id, name, category, colorFamily, style, condition, wearCount }) => ({ id, name, category, colorFamily, style, condition, wearCount })) },
        { timeoutMs: config.timeouts.ai },
      );

      /*
       * The server is asked to include a selected garment, and now enforces it. This is the client's
       * own check on top: a browser can outlive a server build, and "the model ignored my choice" is
       * not something the person looking at the screen can verify or work around. So an outfit that
       * leaves out every selected item is never displayed, whatever the backend answered.
       */
      const selected = preferences.itemIds ?? [];
      const validated = validateRecommendations(response, wardrobe, selected);

      if (selected.length > 0) {
        const keeps = validated.outfits.filter((outfit) =>
          outfit.itemIds.some((id) => selected.includes(id)),
        );

        if (keeps.length === 0) {
          const local = runDemoOutfitRecommendations(wardrobe, preferences);
          return {
            outfits: validateRecommendations(
              { outfits: local.outfits, rejectedItemIds: local.rejectedItemIds, source: 'demo' },
              wardrobe,
              selected,
            ).outfits,
            rejectedItemIds: local.rejectedItemIds,
            source: 'demo',
            engine: 'Selection-anchored recommender — the live model left out your chosen item',
          };
        }

        return { ...validated, outfits: keeps };
      }

      return validated;
    }

    await latency();
    const { outfits, rejectedItemIds } = runDemoOutfitRecommendations(wardrobe, preferences);
    return {
      outfits: validateRecommendations(
        { outfits, rejectedItemIds, source: 'demo' },
        wardrobe,
        preferences.itemIds ?? [],
      ).outfits,
      rejectedItemIds,
      source: 'demo',
      engine: 'Sample heuristic recommender — demo data, not a live AI model',
    };
  },

  async listSaved(): Promise<Outfit[]> {
    if (!config.isDemo) return resolveAssetUrl(await apiClient.get<Outfit[]>(endpoints.outfits.list));
    await latency();
    return writeDb((db) =>
      db.outfits
        .filter((outfit) => outfit.ownerId === currentUserId())
        .sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
    );
  },

  async get(id: string): Promise<Outfit | null> {
    if (!config.isDemo) {
      try {
        return resolveAssetUrl(await apiClient.get<Outfit>(endpoints.outfits.detail(id)));
      } catch {
        return null;
      }
    }
    await latency();
    return writeDb(
      (db) => db.outfits.find((outfit) => outfit.id === id && outfit.ownerId === currentUserId()) ?? null,
    );
  },

  async save(recommendation: OutfitRecommendation, preferences: OutfitPreferences): Promise<Outfit> {
    /*
     * A saved outfit has to point at real garments: saving one that contains a preview item would
     * quietly drop that garment and store a look the user never asked for.
     */
    if (recommendation.itemIds.some(isPendingItemId)) {
      throw new Error(
        'This look includes a garment that is not in your wardrobe yet. Save it to your wardrobe first, then save the outfit.',
      );
    }

    const wardrobe = await loadOwnedWardrobe();
    const ownedIds = recommendation.itemIds.filter((id) => wardrobe.some((item) => item.id === id));
    if (ownedIds.length < 2) {
      throw new Error('This outfit no longer matches your wardrobe. Generate a new combination.');
    }

    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.post<Outfit>(endpoints.outfits.list, {
          name: recommendation.name,
          itemIds: ownedIds,
          occasion: recommendation.occasion,
          style: recommendation.style,
          description: recommendation.description,
          stylingTips: recommendation.stylingTips,
          reason: recommendation.sustainabilityReason,
          preferences,
        }),
      );
    }

    await latency();
    return writeDb((db) => {
      const dupe = db.outfits.find(
        (outfit) =>
          outfit.ownerId === currentUserId() &&
          [...outfit.itemIds].sort().join('|') === [...ownedIds].sort().join('|'),
      );
      if (dupe) return dupe;

      const outfit: Outfit = {
        id: uid('outfit'),
        ownerId: currentUserId(),
        name: recommendation.name,
        itemIds: ownedIds,
        occasion: recommendation.occasion,
        style: recommendation.style,
        description: recommendation.description,
        stylingTips: recommendation.stylingTips,
        sustainabilityReason: recommendation.sustainabilityReason,
        savedAt: nowIso(),
        preferences,
        source: config.isDemo ? 'demo' : 'backend',
      };
      db.outfits.unshift(outfit);
      db.activities.unshift({
        id: uid('act'),
        ownerId: currentUserId(),
        type: 'Outfit saved',
        itemId: null,
        itemName: outfit.name,
        date: nowIso(),
        status: 'Logged',
        details: `Saved a ${outfit.itemIds.length}-piece outfit built from your wardrobe.`,
        origin: 'user activity',
      });
      return outfit;
    });
  },

  async remove(id: string): Promise<void> {
    if (!config.isDemo) {
      await apiClient.delete(endpoints.outfits.detail(id));
      return;
    }
    await latency();
    writeDb((db) => {
      db.outfits = db.outfits.filter(
        (outfit) => !(outfit.id === id && outfit.ownerId === currentUserId()),
      );
      return true;
    });
  },
};

/**
 * Drops any id the user does not own, reports what was dropped, and enforces one garment per body slot.
 *
 * The slot repair is deliberately a repair rather than a rejection: a model that returns two pairs
 * of trousers still returned one usable outfit, so the second bottom half is dropped and the look is
 * kept. `preferIds` protects a hand-picked garment (or the analysed garment being previewed) from
 * being the one that loses its slot.
 */
function validateRecommendations(
  response: OutfitRecommendationResponse,
  wardrobe: ClothingItem[],
  preferIds: Iterable<string> = [],
): OutfitRecommendationResponse {
  const ownedIds = new Set(wardrobe.map((item) => item.id));
  const byId = new Map(wardrobe.map((item) => [item.id, item]));
  const rejected = new Set<string>(response.rejectedItemIds ?? []);

  const outfits = (response.outfits ?? [])
    .map((outfit) => {
      const validIds = (outfit.itemIds ?? []).filter((id) => {
        if (ownedIds.has(id)) return true;
        rejected.add(id);
        return false;
      });
      const items = validIds
        .map((id) => byId.get(id))
        .filter((item): item is ClothingItem => Boolean(item));
      const kept = onePerSlot(items, preferIds).map((item) => item.id);
      return { ...outfit, itemIds: kept };
    })
    .filter((outfit) => outfit.itemIds.length >= 2);

  return { ...response, outfits, rejectedItemIds: Array.from(rejected) };
}
