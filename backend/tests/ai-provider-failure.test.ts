import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

/**
 * A configured provider can still refuse: out of credit, revoked key, outage.
 * The rule is that the product stays usable but never passes sample output off
 * as a live model result — the response must be marked `source: 'demo'` and the
 * label must name the real cause.
 */

// Hoisted: replaces the real provider client for this file.
vi.mock('../src/integrations/openai.client', async () => {
  // Throw the same error type the real client throws, so the test exercises the
  // genuine translation path rather than a lookalike.
  const { aiQuotaExhausted } = await import('../src/utils/errors');
  const refuse = async () => {
    throw aiQuotaExhausted(
      'The AI provider account has no remaining credit, so the live model is unavailable.',
    );
  };
  return { requestVisionCompletion: refuse, requestTextCompletion: refuse };
});

let app: import('express').Express;
let prisma: typeof import('../src/config/prisma').prisma;
let helpers: typeof import('./helpers');

beforeAll(async () => {
  // A key must be present or the service takes the "not configured" path.
  process.env.OPENAI_API_KEY = 'sk-test-not-a-real-key';
  helpers = await import('./helpers');
  app = helpers.getApp();
  prisma = helpers.prisma;
  await helpers.resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('AI provider failure handling', () => {
  it('degrades to the sample engine and says why, instead of a bare error', async () => {
    const user = await helpers.createUser();
    const imageUrl = await helpers.fakeUpload(user.id);

    const response = await user
      .auth(request(helpers.getApp()).post('/api/ai/analyze-clothing'))
      .send({ imageUrl, description: 'green cotton shirt' })
      .expect(200);

    const { source, analysis } = response.body.data;

    // Never presented as a live model result.
    expect(source).toBe('demo');
    expect(analysis.source).toBe('demo');

    // The label names the actual cause rather than blaming a transient outage.
    expect(analysis.engineLabel).toMatch(/not a live AI model/i);
    expect(analysis.engineLabel).toMatch(/no remaining credit/i);

    // And it is still a usable, schema-valid result.
    expect(analysis.category).toBeTruthy();
    expect(analysis.recommendation).toBeTruthy();
  });

  it('marks outfit recommendations the same way', async () => {
    const user = await helpers.createUser();
    await helpers.createWardrobeItem(user, 'Shirt One', { category: 'Shirts' });
    await helpers.createWardrobeItem(user, 'Trousers One', { category: 'Trousers' });

    const response = await user
      .auth(request(helpers.getApp()).post('/api/ai/recommend-outfits'))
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

    expect(response.body.data.source).toBe('demo');
    expect(response.body.data.engine).toMatch(/no remaining credit/i);
    // Still real outfits from real owned garments.
    expect(response.body.data.outfits.length).toBeGreaterThan(0);
  });
});
