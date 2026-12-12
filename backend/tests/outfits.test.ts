import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  createUser,
  createWardrobeItem,
  fakeUpload,
  getApp,
  prisma,
  resetDatabase,
} from './helpers';

const preferences = {
  occasion: 'Casual',
  style: 'Minimal',
  weather: 'Mild',
  colorPreference: 'Neutral',
  comfortPriority: true,
  useUnderusedItems: true,
  avoidColors: [],
  itemIds: [] as string[],
};

describe('outfit recommender + saved outfits', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('refuses to recommend with fewer than two owned items', async () => {
    const user = await createUser();
    await createWardrobeItem(user, 'Only Item');

    const response = await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({ preferences })
      .expect(400);

    expect(response.body.message).toMatch(/at least two/i);
  });

  it('builds outfits only from items the user owns', async () => {
    const user = await createUser();
    await createWardrobeItem(user, 'White Shirt', { category: 'Shirts' });
    await createWardrobeItem(user, 'Black Trousers', { category: 'Trousers', colorFamily: 'Black', color: 'Black' });
    await createWardrobeItem(user, 'White Sneakers', { category: 'Shoes' });

    const response = await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({ preferences })
      .expect(200);

    const { outfits, source, rejectedItemIds } = response.body.data;
    expect(source).toBe('demo'); // labelled fallback, no API key configured
    expect(outfits.length).toBeGreaterThan(0);
    expect(rejectedItemIds).toEqual([]);

    const owned = await prisma.clothingItem.findMany({
      where: { userId: user.id },
      select: { id: true },
    });
    const ownedIds = new Set(owned.map((item) => item.id));

    for (const outfit of outfits) {
      expect(outfit.itemIds.length).toBeGreaterThanOrEqual(2);
      for (const id of outfit.itemIds) {
        // The core guarantee: no invented or foreign item ids.
        expect(ownedIds.has(id)).toBe(true);
      }
    }
  });

  it("rejects another user's item ids in the preferences", async () => {
    const user = await createUser();
    const other = await createUser();
    await createWardrobeItem(user, 'Mine A');
    await createWardrobeItem(user, 'Mine B');
    const foreign = await createWardrobeItem(other, 'Not Yours');

    const response = await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({ preferences: { ...preferences, itemIds: [foreign.id] } })
      .expect(400);

    expect(response.body.details.invalidRequested).toContain(foreign.id);
  });

  it('saves an outfit, links real items, and de-duplicates the same combination', async () => {
    const user = await createUser();
    const first = await createWardrobeItem(user, 'Shirt A');
    const second = await createWardrobeItem(user, 'Trousers B');

    const payload = {
      name: 'Daily two-piece',
      itemIds: [first.id, second.id],
      occasion: 'Casual',
      style: 'Minimal',
      description: 'A simple combination.',
      stylingTips: ['Keep it simple'],
      reason: 'Uses only owned garments.',
    };

    const saved = await user
      .auth(request(getApp()).post('/api/outfits'))
      .send(payload)
      .expect(201);
    expect(saved.body.data.itemIds.sort()).toEqual([first.id, second.id].sort());

    // Saving the same combination again returns the existing outfit.
    const duplicate = await user
      .auth(request(getApp()).post('/api/outfits'))
      .send({ ...payload, name: 'Same combo' })
      .expect(201);
    expect(duplicate.body.data.id).toBe(saved.body.data.id);

    const list = await user.auth(request(getApp()).get('/api/outfits')).expect(200);
    expect(list.body.data).toHaveLength(1);

    await user.auth(request(getApp()).delete(`/api/outfits/${saved.body.data.id}`)).expect(200);
    const after = await user.auth(request(getApp()).get('/api/outfits')).expect(200);
    expect(after.body.data).toHaveLength(0);
  });

  it("refuses to save an outfit containing someone else's item", async () => {
    const user = await createUser();
    const other = await createUser();
    const mine = await createWardrobeItem(user, 'Mine');
    const theirs = await createWardrobeItem(other, 'Theirs');

    const response = await user
      .auth(request(getApp()).post('/api/outfits'))
      .send({
        name: 'Borrowed look',
        itemIds: [mine.id, theirs.id],
        occasion: 'Casual',
        style: 'Minimal',
        description: 'Should fail.',
        reason: 'Should fail.',
      })
      .expect(400);

    expect(response.body.message).toMatch(/wardrobe/i);
  });

  it('keeps an audit record of each recommendation request', async () => {
    const user = await createUser();
    await createWardrobeItem(user, 'Audit A', { category: 'Tops' });
    await createWardrobeItem(user, 'Audit B', { category: 'Trousers' });

    await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({ preferences })
      .expect(200);

    const audit = await prisma.outfitRecommendation.findMany({ where: { userId: user.id } });
    expect(audit).toHaveLength(1);
    expect(audit[0]?.source).toBe('DEMO_FALLBACK');

    const history = await user
      .auth(request(getApp()).get('/api/outfits/recommendations'))
      .expect(200);
    expect(history.body.data).toHaveLength(1);
  });

  it('does not leak saved outfits across accounts', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const a = await createWardrobeItem(owner, 'Owner A');
    const b = await createWardrobeItem(owner, 'Owner B');
    const imageUrl = await fakeUpload(owner.id);
    void imageUrl;

    const saved = await owner
      .auth(request(getApp()).post('/api/outfits'))
      .send({
        name: 'Private',
        itemIds: [a.id, b.id],
        occasion: 'Casual',
        style: 'Minimal',
        description: 'Private outfit.',
        reason: 'Private.',
      })
      .expect(201);

    await stranger.auth(request(getApp()).get(`/api/outfits/${saved.body.data.id}`)).expect(404);
    await stranger.auth(request(getApp()).delete(`/api/outfits/${saved.body.data.id}`)).expect(404);
  });
});
