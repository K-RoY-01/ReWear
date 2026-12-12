import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  createUser,
  createWardrobeItem,
  fakeUpload,
  getApp,
  prisma,
  resetDatabase,
  validClothingPayload,
} from './helpers';

describe('wardrobe + AI analysis', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates, lists, updates and deletes an item the user owns', async () => {
    const user = await createUser();
    const item = await createWardrobeItem(user, 'Grey Knit');

    const list = await user.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].name).toBe('Grey Knit');
    // API labels, not raw enum values.
    expect(list.body.data[0].condition).toBe('Good');
    expect(list.body.data[0].lifeCycleStatus).toBe('In wardrobe');

    const updated = await user
      .auth(request(getApp()).patch(`/api/wardrobe/${item.id}`))
      .send({ name: 'Grey Knit Sweater', condition: 'Fair' })
      .expect(200);
    expect(updated.body.data.name).toBe('Grey Knit Sweater');
    expect(updated.body.data.condition).toBe('Fair');

    await user.auth(request(getApp()).delete(`/api/wardrobe/${item.id}`)).expect(200);
    const after = await user.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(after.body.data).toHaveLength(0);
  });

  it('never lets one user read or modify another user\'s item', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const item = await createWardrobeItem(owner, 'Owner Only Jacket');

    await stranger.auth(request(getApp()).get(`/api/wardrobe/${item.id}`)).expect(404);
    await stranger
      .auth(request(getApp()).patch(`/api/wardrobe/${item.id}`))
      .send({ name: 'Hijacked' })
      .expect(404);
    await stranger.auth(request(getApp()).delete(`/api/wardrobe/${item.id}`)).expect(404);

    // Untouched.
    const stillThere = await owner.auth(request(getApp()).get(`/api/wardrobe/${item.id}`)).expect(200);
    expect(stillThere.body.data.name).toBe('Owner Only Jacket');
  });

  it('rejects an image URL the server did not record', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).post('/api/wardrobe'))
      .send(validClothingPayload('https://evil.example.com/tracked.jpg'))
      .expect(400);

    expect(response.body.message).toMatch(/upload/i);
  });

  it('records wear events and writes exactly one reuse activity per day', async () => {
    const user = await createUser();
    const item = await createWardrobeItem(user, 'Worn Shirt');

    const first = await user
      .auth(request(getApp()).post(`/api/wardrobe/${item.id}/wear`))
      .send({})
      .expect(200);
    expect(first.body.data.wearCount).toBe(1);

    // Same day again — the dedupe key must prevent a second activity row.
    await user.auth(request(getApp()).post(`/api/wardrobe/${item.id}/wear`)).send({}).expect(200);

    const activities = await user
      .auth(request(getApp()).get('/api/sustainability/activities'))
      .expect(200);
    const reuse = activities.body.data.filter(
      (a: { type: string }) => a.type === 'Clothing reused',
    );
    expect(reuse).toHaveLength(1);

    const detail = await user.auth(request(getApp()).get(`/api/wardrobe/${item.id}`)).expect(200);
    expect(detail.body.data.wearCount).toBe(2);
  });

  it('analyses an uploaded photo and labels fallback output as demo', async () => {
    const user = await createUser();
    const imageUrl = await fakeUpload(user.id);

    const response = await user
      .auth(request(getApp()).post('/api/ai/analyze-clothing'))
      .send({ imageUrl, description: 'white oxford cotton shirt' })
      .expect(200);

    const { analysis, source } = response.body.data;
    // No OPENAI_API_KEY is configured in tests, so the response must say so.
    expect(source).toBe('demo');
    expect(analysis.source).toBe('demo');
    expect(analysis.engineLabel).toMatch(/not a live AI model/i);
    expect(['Reuse', 'Repair', 'Needs Manual Review']).toContain(analysis.recommendation);
    // Material must be hedged, never asserted.
    expect(analysis.material.toLowerCase()).toMatch(/possibly|not identifiable|looks like/);
  });

  it('refuses to analyse an image the user never uploaded', async () => {
    const user = await createUser();
    const other = await createUser();
    const foreignImage = await fakeUpload(other.id);

    const response = await user
      .auth(request(getApp()).post('/api/ai/analyze-clothing'))
      .send({ imageUrl: foreignImage })
      .expect(400);
    expect(response.body.message).toMatch(/upload/i);
  });

  it('confirms a reviewed analysis onto the item and stores history', async () => {
    const user = await createUser();
    const item = await createWardrobeItem(user, 'Needs Review Item');
    const imageUrl = await fakeUpload(user.id);

    const analyzed = await user
      .auth(request(getApp()).post('/api/ai/analyze-clothing'))
      .send({ imageUrl, description: 'grey knit cardigan' })
      .expect(200);

    const analysis = {
      ...analyzed.body.data.analysis,
      condition: 'Fair',
      recommendation: 'Repair',
      explanation: 'Reviewed by the user: the cuff needs mending.',
    };

    const confirmed = await user
      .auth(request(getApp()).post('/api/ai/analyze-clothing/confirm'))
      .send({ itemId: item.id, analysis })
      .expect(200);

    expect(confirmed.body.data.item.condition).toBe('Fair');
    expect(confirmed.body.data.item.lifeCycleStatus).toBe('Needs repair');

    const history = await user
      .auth(request(getApp()).get(`/api/wardrobe/${item.id}/analysis`))
      .expect(200);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0].recommendation).toBe('Repair');
  });

  it('rejects a malformed analysis payload', async () => {
    const user = await createUser();
    const item = await createWardrobeItem(user, 'Malformed Target');

    const response = await user
      .auth(request(getApp()).post('/api/ai/analyze-clothing/confirm'))
      .send({ itemId: item.id, analysis: { category: 'NotACategory' } })
      .expect(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });
});
