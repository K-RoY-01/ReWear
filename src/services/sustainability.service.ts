import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import {
  buildDistribution,
  buildMonthlySeries,
  computeAchievements,
  computeScore,
} from '@/services/demo/sustainability-engine';
import type { ActivityType, SustainabilityActivity, SustainabilitySummary } from '@/types';

export interface MethodologyReference {
  id: string;
  claim: string;
  source: string;
  url: string;
  note: string;
}

/**
 * Published research referenced in the UI. These are *context* figures from
 * third-party studies — ReWear does not convert them into per-item CO2 or water
 * savings, because doing so would require assumptions we cannot defend.
 */
export const methodologyReferences: MethodologyReference[] = [
  {
    id: 'wrap-2017',
    claim:
      'Extending the active life of clothing by nine months reduces its carbon, water and waste footprints by around 20–30%.',
    source: 'WRAP, “Valuing Our Clothes: the cost of UK fashion” (2017)',
    url: 'https://wrap.org.uk/resources/report/valuing-our-clothes-cost-uk-fashion',
    note:
      'Reported at the level of national clothing consumption, not per garment. ReWear shows your activity counts alongside this context rather than multiplying it into a savings figure.',
  },
  {
    id: 'ellen-macarthur',
    claim:
      'A circular economy for textiles keeps materials in use through reuse, repair, remaking and recycling instead of linear take-make-dispose.',
    source: 'Ellen MacArthur Foundation — Circular economy for fashion',
    url: 'https://ellenmacarthurfoundation.org/topics/fashion/overview',
    note: 'Frames why repair and re-wear sit above recycling in the waste hierarchy.',
  },
];

export const sustainabilityService = {
  async listActivities(): Promise<SustainabilityActivity[]> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.get<SustainabilityActivity[]>(endpoints.sustainability.activities),
      );
    }
    await latency();
    return writeDb((db) =>
      db.activities
        .filter((activity) => activity.ownerId === currentUserId())
        .sort((a, b) => b.date.localeCompare(a.date)),
    );
  },

  async summary(): Promise<SustainabilitySummary> {
    if (!config.isDemo) {
      return apiClient.get<SustainabilitySummary>(endpoints.sustainability.summary);
    }
    await latency();

    const { activities, outfitCount } = writeDb((db) => ({
      activities: db.activities
        .filter((activity) => activity.ownerId === currentUserId())
        .sort((a, b) => b.date.localeCompare(a.date)),
      outfitCount: db.outfits.filter((outfit) => outfit.ownerId === currentUserId()).length,
    }));

    const countOf = (type: ActivityType) => activities.filter((a) => a.type === type).length;
    const repaired = countOf('Clothing repaired');
    const donated = countOf('Clothing donated');
    const exchanges = countOf('Exchange completed');
    const resales = countOf('Resale completed');
    const upcycled = countOf('Clothing upcycled');
    const recycled = countOf('Clothing recycled');
    const reused = countOf('Clothing reused');

    return {
      reused,
      repaired,
      donated,
      exchanges,
      resales,
      upcycled,
      recycled,
      totalCircular: reused + repaired + donated + exchanges + resales + upcycled + recycled,
      itemsSavedFromWaste: repaired + exchanges + donated + resales + upcycled,
      monthly: buildMonthlySeries(activities),
      distribution: buildDistribution(activities),
      score: computeScore(activities),
      achievements: computeAchievements(activities, {
        outfitCount,
        wardrobeSize: 0,
      }),
      wardrobeUsage: [],
    };
  },

  /** Lets a user log a circular action that happened offline. */
  async logActivity(input: {
    type: ActivityType;
    itemName: string;
    itemId?: string | null;
    details: string;
  }): Promise<SustainabilityActivity> {
    if (!config.isDemo) {
      return apiClient.post<SustainabilityActivity>(endpoints.sustainability.activities, input);
    }
    await latency();
    return writeDb((db) => {
      const record: SustainabilityActivity = {
        id: uid('act'),
        ownerId: currentUserId(),
        type: input.type,
        itemId: input.itemId ?? null,
        itemName: input.itemName,
        date: nowIso(),
        status: 'Completed',
        details: input.details,
        origin: 'user activity',
      };
      db.activities.unshift(record);
      return record;
    });
  },
};
