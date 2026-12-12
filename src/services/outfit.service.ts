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
import type {
  ClothingItem,
  Outfit,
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

export const outfitService = {
  async recommend(preferences: OutfitPreferences): Promise<OutfitRecommendationResponse> {
    const wardrobe = await loadOwnedWardrobe();
    if (wardrobe.length < 2) {
      return { outfits: [], rejectedItemIds: [], source: config.isDemo ? 'demo' : 'backend' };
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
      const validated = validateRecommendations(response, wardrobe);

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
      outfits: validateRecommendations({ outfits, rejectedItemIds, source: 'demo' }, wardrobe).outfits,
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

/** Drops any id the user does not own, and reports what was dropped. */
function validateRecommendations(
  response: OutfitRecommendationResponse,
  wardrobe: ClothingItem[],
): OutfitRecommendationResponse {
  const ownedIds = new Set(wardrobe.map((item) => item.id));
  const rejected = new Set<string>(response.rejectedItemIds ?? []);

  const outfits = (response.outfits ?? [])
    .map((outfit) => {
      const validIds = (outfit.itemIds ?? []).filter((id) => {
        if (ownedIds.has(id)) return true;
        rejected.add(id);
        return false;
      });
      return { ...outfit, itemIds: validIds };
    })
    .filter((outfit) => outfit.itemIds.length >= 2);

  return { ...response, outfits, rejectedItemIds: Array.from(rejected) };
}
