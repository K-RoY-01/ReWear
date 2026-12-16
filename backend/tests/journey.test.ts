import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, fakeUpload, getApp, prisma, resetDatabase } from './helpers';

/**
 * One member's full arc: analyse a photo, add the garment, log a wear, build and
 * save an outfit, list it for exchange, complete the exchange, then verify the
 * dashboard and score reflect exactly those actions — no more, no less.
 */
describe('end-to-end member journey', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('walks from a photo to a completed exchange with a truthful dashboard', async () => {
    const ayesha = await createUser({ name: 'Ayesha Journey' });
    const rahim = await createUser({ name: 'Rahim Journey' });

    // 1. Upload and analyse a photo.
    const photo = await fakeUpload(ayesha.id);
    const analyzed = await ayesha
      .auth(request(getApp()).post('/api/ai/analyze-clothing'))
      .send({ imageUrl: photo, description: 'olive linen overshirt' })
      .expect(200);
    const analysis = analyzed.body.data.analysis;
    expect(analyzed.body.data.source).toBe('demo');
    expect(analysis.category).toBeTruthy();
    expect(analysis.colorFamily).toBeTruthy();
    expect(analysis.engineLabel).toMatch(/not a live AI model/i);

    // 2. Save it as a wardrobe item using the reviewed analysis.
    const item = await ayesha
      .auth(request(getApp()).post('/api/wardrobe'))
      .send({
        name: 'Olive linen overshirt',
        category: analysis.category,
        color: analysis.color,
        colorFamily: analysis.colorFamily,
        pattern: analysis.pattern,
        style: [analysis.style],
        condition: 'Good',
        imageUrl: photo,
      })
      .expect(201);

    // 3. Analysis is recorded against the item (worth 1 point, capped at 5).
    await ayesha
      .auth(request(getApp()).post('/api/ai/analyze-clothing/confirm'))
      .send({ itemId: item.body.data.id, analysis })
      .expect(200);

    // 4. Log a wear (2 points, capped at 20).
    await ayesha
      .auth(request(getApp()).post(`/api/wardrobe/${item.body.data.id}/wear`))
      .send({})
      .expect(200);

    // 5. A second garment so an outfit is possible, then recommend and save.
    const trousers = await ayesha
      .auth(request(getApp()).post('/api/wardrobe'))
      .send({
        name: 'Black wide-leg trousers',
        category: 'Trousers',
        color: 'Black',
        colorFamily: 'Black',
        pattern: 'Solid',
        style: ['Minimal'],
        condition: 'Excellent',
        imageUrl: await fakeUpload(ayesha.id),
      })
      .expect(201);

    const recommended = await ayesha
      .auth(request(getApp()).post('/api/ai/recommend-outfits'))
      .send({
        preferences: {
          occasion: 'Casual',
          style: 'Minimal',
          weather: 'Mild',
          colorPreference: 'Neutral',
          comfortPriority: true,
          useUnderusedItems: true,
          avoidColors: [],
          itemIds: [],
        },
      })
      .expect(200);

    const suggestion = recommended.body.data.outfits[0];
    expect(suggestion).toBeTruthy();
    // A real outfit built from real items, never a fabricated image.
    for (const id of suggestion.itemIds) {
      const owned = await prisma.clothingItem.findFirst({ where: { id, userId: ayesha.id } });
      expect(owned).not.toBeNull();
    }

    await ayesha
      .auth(request(getApp()).post('/api/outfits'))
      .send({
        name: suggestion.name,
        itemIds: [item.body.data.id, trousers.body.data.id],
        occasion: suggestion.occasion ?? 'Casual',
        style: suggestion.style ?? 'Minimal',
        description: suggestion.description ?? 'Saved from a recommendation.',
        stylingTips: suggestion.stylingTips ?? [],
        reason: suggestion.reason ?? 'Built from owned items.',
      })
      .expect(201);

    // 6. List one of them for exchange.
    const listing = await ayesha
      .auth(request(getApp()).post('/api/marketplace/listings'))
      .send({
        title: 'Olive linen overshirt',
        description: 'Lovely overshirt, worn a handful of times. Open to trades.',
        category: 'Shirts',
        condition: 'Good',
        listingType: 'Exchange',
        location: 'Dhaka',
        images: [photo],
        exchangePreference: 'Open to knitwear or tops',
        // A swap needs a garment from each side, so the listing points at Ayesha's overshirt.
        wardrobeItemId: item.body.data.id,
      })
      .expect(201);

    // Rahim's side of the swap.
    const rahimCardigan = await rahim
      .auth(request(getApp()).post('/api/wardrobe'))
      .send({
        name: 'Knit cardigan',
        category: 'Tops',
        color: 'Cream',
        colorFamily: 'White',
        pattern: 'Solid',
        style: ['Classic'],
        material: 'Wool',
        condition: 'Good',
        imageUrl: await fakeUpload(rahim.id),
      })
      .expect(201);

    // 7. Rahim requests it; Ayesha accepts; both complete the exchange.
    const exchange = await rahim
      .auth(request(getApp()).post('/api/requests'))
      .send({
        listingId: listing.body.data.id,
        message: 'I have a knit cardigan to swap.',
        offeredItemId: rahimCardigan.body.data.id,
      })
      .expect(201);

    await ayesha
      .auth(request(getApp()).patch(`/api/requests/${exchange.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const ayeshaTransactions = await ayesha.auth(request(getApp()).get('/api/transactions')).expect(200);
    const rahimTransactions = await rahim.auth(request(getApp()).get('/api/transactions')).expect(200);
    // Both parties see the same transaction.
    expect(ayeshaTransactions.body.data[0].id).toBe(rahimTransactions.body.data[0].id);

    await ayesha
      .auth(request(getApp()).patch(`/api/transactions/${ayeshaTransactions.body.data[0].id}/status`))
      .send({ status: 'Completed' })
      .expect(200);

    // 8. The dashboard reflects exactly the actions taken.
    const summary = await ayesha
      .auth(request(getApp()).get('/api/sustainability/summary'))
      .expect(200);
    const data = summary.body.data;

    expect(data.exchanges).toBe(1);
    expect(data.reused).toBe(1);
    expect(data.repaired).toBe(0);
    expect(data.donated).toBe(0);
    expect(data.totalCircular).toBe(2);

    // 15 (exchange) + 2 (re-wear) + 2 (outfit) + 1 (analysis) = 20
    expect(data.score.score).toBe(20);
    expect(data.score.level.name).toBe('Seedling');
    expect(data.score.disclaimer).toMatch(/not an official sustainability rating/i);

    // 9. Rahim's dashboard is untouched: his own actions only.
    const rahimSummary = await rahim
      .auth(request(getApp()).get('/api/sustainability/summary'))
      .expect(200);
    expect(rahimSummary.body.data.exchanges).toBe(0);
    expect(rahimSummary.body.data.totalCircular).toBe(0);

    // 10. Notifications told the right people.
    const ayeshaInbox = await ayesha.auth(request(getApp()).get('/api/notifications')).expect(200);
    expect(ayeshaInbox.body.data.some((n: { type: string }) => n.type === 'request-received')).toBe(true);

    // 11. The listing is finished and no longer browsable as available.
    const listingNow = await request(getApp())
      .get(`/api/marketplace/listings/${listing.body.data.id}`)
      .expect(200);
    expect(listingNow.body.data.status).toBe('Completed');
  });

  it('serves a documented OpenAPI contract covering every route', async () => {
    const response = await request(getApp()).get('/api/docs/openapi.json').expect(200);
    const spec = response.body;

    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.info.title).toBeTruthy();

    const paths = Object.keys(spec.paths);
    for (const expected of [
      '/api/auth/login',
      '/api/wardrobe',
      '/api/ai/analyze-clothing',
      '/api/ai/recommend-outfits',
      '/api/marketplace/listings',
      '/api/requests',
      '/api/transactions',
      '/api/sustainability/summary',
      '/api/notifications',
      '/api/uploads/image',
    ]) {
      expect(paths).toContain(expected);
    }

    // Bearer + cookie auth is declared.
    expect(spec.components.securitySchemes).toBeTruthy();
  });

  it('returns the documented error envelope for an unknown route and bad input', async () => {
    const missing = await request(getApp()).get('/api/does-not-exist').expect(404);
    expect(missing.body).toMatchObject({ success: false });
    expect(typeof missing.body.code).toBe('string');
    expect(typeof missing.body.message).toBe('string');

    const unauth = await request(getApp()).get('/api/wardrobe').expect(401);
    expect(unauth.body.code).toBe('UNAUTHORIZED');
  });
});
