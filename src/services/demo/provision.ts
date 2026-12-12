/**
 * Gives every locally-created demo account its own populated workspace.
 *
 * The seed collections are cloned for the new user id and internal references
 * (outfit item ids, activity item ids, request participants) are remapped so
 * the sample data stays internally consistent for that account.
 */
import { createSeedDatabase, USER_AYESHA } from '@/mocks/seed';
import type { DemoDatabase, User } from '@/types';

const PRIMARY = USER_AYESHA;

export function provisionWorkspace(user: User): {
  wardrobe: DemoDatabase['wardrobe'];
  outfits: DemoDatabase['outfits'];
  requests: DemoDatabase['requests'];
  transactions: DemoDatabase['transactions'];
  activities: DemoDatabase['activities'];
  notifications: DemoDatabase['notifications'];
} {
  const seed = createSeedDatabase();
  const suffix = user.id.slice(-5);
  const mapId = (id: string) => `item_${suffix}_${id}`;

  const wardrobe = seed.wardrobe
    .filter((item) => item.ownerId === PRIMARY)
    .map((item) => ({
      ...item,
      id: mapId(item.id),
      ownerId: user.id,
      isSeed: true,
    }));

  const outfits = seed.outfits
    .filter((outfit) => outfit.ownerId === PRIMARY)
    .map((outfit) => ({
      ...outfit,
      id: `outfit_${suffix}_${outfit.id}`,
      ownerId: user.id,
      itemIds: outfit.itemIds.map(mapId),
      isSeed: true,
    }));

  const requests = seed.requests
    .filter((request) => request.requesterId === PRIMARY)
    .map((request) => ({
      ...request,
      id: `req_${suffix}_${request.id}`,
      requesterId: user.id,
      requesterName: user.name,
      isSeed: true,
    }));

  const transactions = seed.transactions
    .filter((txn) => txn.participantIds.includes(PRIMARY))
    .map((txn) => ({
      ...txn,
      id: `txn_${suffix}_${txn.id}`,
      requestId: txn.requestId ? `req_${suffix}_${txn.requestId}` : null,
      participantIds: txn.participantIds.map((id) => (id === PRIMARY ? user.id : id)),
      participantNames: txn.participantNames.map((name) => (name === 'Ayesha Rahman' ? user.name : name)),
      requesterId: txn.requesterId === PRIMARY ? user.id : txn.requesterId,
      isSeed: true,
    }));

  const activities = seed.activities
    .filter((activity) => activity.ownerId === PRIMARY)
    .map((activity) => ({
      ...activity,
      id: `act_${suffix}_${activity.id}`,
      ownerId: user.id,
      itemId: activity.itemId ? mapId(activity.itemId) : null,
      origin: 'seeded demo' as const,
    }));

  const notifications = seed.notifications
    .filter((notification) => notification.ownerId === PRIMARY)
    .map((notification) => ({
      ...notification,
      id: `notif_${suffix}_${notification.id}`,
      ownerId: user.id,
      isSeed: true,
    }));

  return { wardrobe, outfits, requests, transactions, activities, notifications };
}
