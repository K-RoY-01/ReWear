import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, createWardrobeItem, getApp, prisma, resetDatabase } from './helpers';

/*
 * The recommender accepts garments that are not in the wardrobe yet — an analysed item the user is
 * considering — identified with a `pending:` id and capped at three. The cap is a product decision
 * (the question is "would this go with what I own?", not "import a second wardrobe"), so it is
 * pinned here rather than left to the schema alone.
 */

const basePreferences = {
  occasion: 'Casual',
  style: 'Minimal',
  weather: 'Mild',
  colorPreference: 'Neutral',
  comfortPriority: false,
  useUnderusedItems: false,
  avoidColors: [] as string[],
  itemIds: [] as string[],
};

const previewGarment = (index: number, category: string) => ({
  id: `pending:analysis-${index}`,
  name: `Preview garment ${index}`,
  category,
  colorFamily: 'Neutral',
  style: ['Minimal'],
  condition: 'Good',
});

const threePreviews = [
  previewGarment(1, 'Tops'),
  previewGarment(2, 'Trousers'),
  previewGarment(3, 'Shoes'),
];

describe('outfit recommender — preview garments', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('accepts three preview garments alongside an empty wardrobe', async () => {
    const user = await createUser();

    const response = await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({ preferences: { ...basePreferences, extraItems: threePreviews } })
      .expect(200);

    expect(response.body.success).toBe(true);
  });

  it('rejects a fourth preview garment and names the field that is wrong', async () => {
    const user = await createUser();

    const response = await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({
        preferences: {
          ...basePreferences,
          extraItems: [...threePreviews, previewGarment(4, 'Accessories')],
        },
      })
      .expect(400);

    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'preferences.extraItems' }),
      ]),
    );
  });

  it('rejects a preview garment whose id does not carry the pending: marker', async () => {
    const user = await createUser();

    const response = await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({
        preferences: {
          ...basePreferences,
          extraItems: [
            { ...previewGarment(1, 'Tops'), id: 'analysis-1' },
            previewGarment(2, 'Trousers'),
          ],
        },
      })
      .expect(400);

    expect(response.body.message).toMatch(/pending id/i);
  });

  it('refuses to style an item the user neither owns nor sent as a preview', async () => {
    const user = await createUser();
    await createWardrobeItem(user, 'White Shirt');
    await createWardrobeItem(user, 'Navy Trousers');

    const response = await user
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({ preferences: { ...basePreferences, itemIds: ['ghost-item'] } })
      .expect(400);

    expect(response.body.message).toMatch(/left your wardrobe/i);
    expect(response.body.details).toMatchObject({ invalidRequested: ['ghost-item'] });
  });
});
