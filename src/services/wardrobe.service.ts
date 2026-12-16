import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { nowIso, uid } from '@/lib/utils';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type {
  ClothingItem,
  SustainabilityActivity,
  WardrobeFilters,
} from '@/types';
import { DEPARTED_LIFE_CYCLE_STATUSES } from '@/types';

export type NewClothingItem = Omit<
  ClothingItem,
  'id' | 'ownerId' | 'addedAt' | 'wearCount' | 'lifeCycleStatus'
> & {
  lifeCycleStatus?: ClothingItem['lifeCycleStatus'];
  wearCount?: number;
};

function applyFilters(items: ClothingItem[], filters: WardrobeFilters): ClothingItem[] {
  const search = filters.search?.trim().toLowerCase();
  const result = items.filter((item) => {
    if (
      search &&
      ![item.name, item.color, item.brand ?? '', item.category, item.pattern, item.style.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(search)
    ) {
      return false;
    }
    if (filters.categories?.length && !filters.categories.includes(item.category)) return false;
    if (filters.colorFamilies?.length && !filters.colorFamilies.includes(item.colorFamily)) return false;
    if (filters.conditions?.length && !filters.conditions.includes(item.condition)) return false;
    if (
      filters.lifeCycleStatuses?.length &&
      !filters.lifeCycleStatuses.includes(item.lifeCycleStatus)
    )
      return false;
    return true;
  });

  switch (filters.sort) {
    case 'oldest':
      return result.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
    case 'name':
      return result.sort((a, b) => a.name.localeCompare(b.name));
    case 'most-worn':
      return result.sort((a, b) => b.wearCount - a.wearCount);
    case 'least-worn':
      return result.sort((a, b) => a.wearCount - b.wearCount);
    default:
      return result.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }
}

/**
 * Activity records are only written for things that actually happened — a
 * repair is logged when it is completed, not when it is requested.
 */
function logActivity(activity: Omit<SustainabilityActivity, 'id' | 'ownerId' | 'origin'>) {
  return writeDb((db) => {
    const record: SustainabilityActivity = {
      ...activity,
      id: uid('act'),
      ownerId: currentUserId(),
      origin: 'user activity',
    };
    db.activities.unshift(record);
    return record;
  });
}

function requireOwnedItem(id: string) {
  return writeDb((db) => {
    const item = db.wardrobe.find((entry) => entry.id === id && entry.ownerId === currentUserId());
    if (!item) throw new Error('That item is not in your wardrobe.');
    return item;
  });
}

export const wardrobeService = {
  async list(filters: WardrobeFilters = {}): Promise<ClothingItem[]> {
    if (!config.isDemo) {
      const items = await apiClient.get<ClothingItem[]>(endpoints.wardrobe.list, {
        search: filters.search,
        category: filters.categories?.join(','),
        color: filters.colorFamilies?.join(','),
        condition: filters.conditions?.join(','),
        status: filters.lifeCycleStatuses?.join(','),
        sort: filters.sort,
      });
      return resolveAssetUrl(items);
    }
    await latency();
    return writeDb((db) =>
      applyFilters(
        db.wardrobe.filter((item) => item.ownerId === currentUserId()),
        filters,
      ),
    );
  },

  async get(id: string): Promise<ClothingItem | null> {
    if (!config.isDemo) {
      try {
        return resolveAssetUrl(await apiClient.get<ClothingItem>(endpoints.wardrobe.detail(id)));
      } catch (error) {
        // A missing or foreign item is a "not found", not a page-level failure.
        if (error instanceof Error && 'status' in error && (error as { status: number }).status === 404) {
          return null;
        }
        throw error;
      }
    }
    await latency();
    return writeDb(
      (db) => db.wardrobe.find((item) => item.id === id && item.ownerId === currentUserId()) ?? null,
    );
  },

  async create(input: NewClothingItem): Promise<ClothingItem> {
    if (!config.isDemo) {
      return resolveAssetUrl(await apiClient.post<ClothingItem>(endpoints.wardrobe.create, input));
    }
    await latency();
    const item: ClothingItem = {
      ...input,
      id: uid('item'),
      ownerId: currentUserId(),
      addedAt: nowIso(),
      wearCount: input.wearCount ?? 0,
      lifeCycleStatus: input.lifeCycleStatus ?? 'In wardrobe',
    };
    writeDb((db) => {
      db.wardrobe.unshift(item);
      return true;
    });
    return item;
  },

  async update(id: string, patch: Partial<ClothingItem>): Promise<ClothingItem> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.patch<ClothingItem>(endpoints.wardrobe.detail(id), patch),
      );
    }
    await latency();
    return writeDb((db) => {
      const index = db.wardrobe.findIndex((item) => item.id === id && item.ownerId === currentUserId());
      if (index === -1) throw new Error('That item is not in your wardrobe.');
      db.wardrobe[index] = { ...db.wardrobe[index], ...patch, id: db.wardrobe[index].id };
      return db.wardrobe[index];
    });
  },

  async remove(id: string): Promise<void> {
    if (!config.isDemo) {
      await apiClient.delete(endpoints.wardrobe.detail(id));
      return;
    }
    await latency();
    writeDb((db) => {
      db.wardrobe = db.wardrobe.filter((item) => !(item.id === id && item.ownerId === currentUserId()));
      // Keep saved outfits valid: drop the removed item, discard empty outfits.
      db.outfits = db.outfits
        .map((outfit) => ({ ...outfit, itemIds: outfit.itemIds.filter((itemId) => itemId !== id) }))
        .filter((outfit) => outfit.itemIds.length > 0);
      return true;
    });
  },

  /** Records an actual wear event — this is a real reuse signal. */
  async recordWear(id: string): Promise<ClothingItem> {
    if (!config.isDemo) {
      return resolveAssetUrl(
        await apiClient.post<ClothingItem>(endpoints.wardrobe.wear(id), {}),
      );
    }
    const owned = requireOwnedItem(id);
    /*
     * Rows stay after a garment leaves the wardrobe, because their history belongs there. Wearing one
     * is not history — it would credit a garment the user no longer owns.
     */
    if (DEPARTED_LIFE_CYCLE_STATUSES.includes(owned.lifeCycleStatus)) {
      throw new Error(
        `“${owned.name}” has left your wardrobe, so it can no longer be logged as worn.`,
      );
    }
    await latency();
    const updated = writeDb((db) => {
      const target = db.wardrobe.find((entry) => entry.id === id && entry.ownerId === currentUserId())!;
      target.wearCount += 1;
      target.lastWornAt = nowIso();
      return { ...target };
    });
    logActivity({
      type: 'Clothing reused',
      itemId: updated.id,
      itemName: updated.name,
      date: nowIso(),
      status: 'Logged',
      details: `Wear event recorded — ${updated.wearCount} total wear${updated.wearCount === 1 ? '' : 's'}.`,
    });
    return updated;
  },

  /** Flags an item for repair. No accomplishment is claimed at this point. */
  async markForRepair(id: string): Promise<ClothingItem> {
    return this.update(id, { lifeCycleStatus: 'Needs repair' });
  },

  /** Marks a repair as completed and records the circular activity. */
  async completeRepair(id: string): Promise<ClothingItem> {
    if (!config.isDemo) {
      // The server records the activity; without this the item changed but nothing was logged.
      return resolveAssetUrl(await apiClient.post<ClothingItem>(endpoints.wardrobe.repair(id), {}));
    }
    const updated = await this.update(id, { lifeCycleStatus: 'In wardrobe' });
    logActivity({
      type: 'Clothing repaired',
      itemId: updated.id,
      itemName: updated.name,
      date: nowIso(),
      status: 'Completed',
      details: 'Repair completed — the item returned to your wearable wardrobe.',
    });
    return updated;
  },

  /** Queues an item for donation. Nothing is claimed as donated yet. */
  async prepareForDonation(id: string): Promise<ClothingItem> {
    return this.update(id, { lifeCycleStatus: 'Listed' });
  },

  /** Confirms the donation actually happened. */
  async markDonated(id: string): Promise<ClothingItem> {
    if (!config.isDemo) {
      return resolveAssetUrl(await apiClient.post<ClothingItem>(endpoints.wardrobe.donate(id), {}));
    }
    const updated = await this.update(id, { lifeCycleStatus: 'Donated' });
    logActivity({
      type: 'Clothing donated',
      itemId: updated.id,
      itemName: updated.name,
      date: nowIso(),
      status: 'Completed',
      details: 'Donation handed over and confirmed by you.',
    });
    return updated;
  },

  counts(items: ClothingItem[]): Record<string, number> {
    const result: Record<string, number> = { All: items.length };
    items.forEach((item) => {
      result[item.category] = (result[item.category] ?? 0) + 1;
    });
    return result;
  },
};
