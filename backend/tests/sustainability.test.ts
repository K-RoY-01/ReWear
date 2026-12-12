import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, createWardrobeItem, getApp, prisma, resetDatabase } from './helpers';
import { SCORE_RULES, computeScore } from '../src/services/sustainability-score.service';

describe('sustainability dashboard + score', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('starts a new account at zero with no invented metrics', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).get('/api/sustainability/summary'))
      .expect(200);

    const summary = response.body.data;
    expect(summary.totalCircular).toBe(0);
    expect(summary.reused).toBe(0);
    expect(summary.score.score).toBe(0);
    expect(summary.distribution).toEqual([]);
    // Six months of points, zero-filled rather than estimated.
    expect(summary.monthly).toHaveLength(6);
    expect(summary.monthly.every((m: { circular: number }) => m.circular === 0)).toBe(true);
  });

  it('never reports carbon, water or waste quantities', async () => {
    const user = await createUser();
    const item = await createWardrobeItem(user, 'Countable Item');
    await user.auth(request(getApp()).post(`/api/wardrobe/${item.id}/wear`)).send({}).expect(200);

    const response = await user
      .auth(request(getApp()).get('/api/sustainability/summary'))
      .expect(200);

    /*
     * The summary may *mention* these words only in the disclaimer that says we
     * do not measure them. What it must never do is attach a number to them,
     * e.g. "12 kg CO2 saved" — that would be a fabricated environmental claim.
     */
    const disclaimer = response.body.data.score.disclaimer as string;
    expect(disclaimer).toMatch(/does not measure carbon, water or waste/i);

    // Strip the disclaimer, then assert no quantities remain anywhere.
    const payload = JSON.stringify(response.body).replace(disclaimer, '');
    expect(payload).not.toMatch(/\d+\s*(kg|kgs|litres|liters|gallons|tonnes|tons)\b/i);
    expect(payload).not.toMatch(/co2|carbon footprint|water saved|waste saved/i);

    // And the counts it does report are real integers from the ledger.
    expect(Number.isInteger(response.body.data.totalCircular)).toBe(true);
    expect(response.body.data.reused).toBe(1);
  });

  it('exposes the scoring formula and a disclosure that it is not a certification', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).get('/api/sustainability/score'))
      .expect(200);

    const score = response.body.data;
    expect(score.rules).toHaveLength(SCORE_RULES.length);
    expect(score.calculationVersion).toBe('1.0.0');
    expect(score.disclaimer).toMatch(/not an official sustainability rating/i);
    for (const rule of score.rules) {
      expect(rule).toHaveProperty('points');
      expect(rule).toHaveProperty('cap');
      expect(rule).toHaveProperty('detail');
    }
  });

  it('computes the documented score deterministically from the ledger', () => {
    const activities = [
      { activityType: 'CLOTHING_REPAIRED' as const },
      { activityType: 'CLOTHING_REPAIRED' as const },
      { activityType: 'CLOTHING_DONATED' as const },
      { activityType: 'OUTFIT_SAVED' as const },
      { activityType: 'OUTFIT_SAVED' as const },
    ];

    // 2 repairs x12 = 24, 1 donation x10 = 10, 2 outfits x2 = 4  ->  38
    expect(computeScore(activities).score).toBe(38);
    // Same input, same output — no randomness anywhere in the score.
    expect(computeScore(activities).score).toBe(computeScore([...activities]).score);
    expect(computeScore([]).score).toBe(0);
  });

  it('applies the documented caps so farming one action cannot inflate the score', () => {
    // 20 repairs would be 240 points uncapped; the cap is 48.
    const many = Array.from({ length: 20 }, () => ({ activityType: 'CLOTHING_REPAIRED' as const }));
    const score = computeScore(many);
    expect(score.score).toBe(48);
    expect(score.breakdown.find((row) => row.label === 'Clothing repaired')?.points).toBe(48);
  });

  it('counts a manual activity once and reflects it immediately', async () => {
    const user = await createUser();

    const logged = await user
      .auth(request(getApp()).post('/api/sustainability/activities'))
      .send({ type: 'Clothing repaired', details: 'Mended a hem at home.' })
      .expect(201);
    expect(logged.body.data.type).toBe('Clothing repaired');

    const summary = await user.auth(request(getApp()).get('/api/sustainability/summary')).expect(200);
    expect(summary.body.data.repaired).toBe(1);
    expect(summary.body.data.score.score).toBe(12);

    // Two manual entries are two distinct events (not deduplicated).
    await user
      .auth(request(getApp()).post('/api/sustainability/activities'))
      .send({ type: 'Clothing repaired', details: 'Second repair.' })
      .expect(201);
    const after = await user.auth(request(getApp()).get('/api/sustainability/summary')).expect(200);
    expect(after.body.data.repaired).toBe(2);
  });

  it('rejects an activity type that cannot be logged manually', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).post('/api/sustainability/activities'))
      .send({ type: 'Something Else' })
      .expect(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('keeps every user dashboard separate', async () => {
    const alice = await createUser();
    const bob = await createUser();

    await alice
      .auth(request(getApp()).post('/api/sustainability/activities'))
      .send({ type: 'Clothing donated' })
      .expect(201);

    const bobSummary = await bob.auth(request(getApp()).get('/api/sustainability/summary')).expect(200);
    expect(bobSummary.body.data.donated).toBe(0);
    expect(bobSummary.body.data.score.score).toBe(0);
  });

  it('unlocks achievements from real counts', async () => {
    const user = await createUser();
    for (let index = 0; index < 10; index += 1) {
      await user
        .auth(request(getApp()).post('/api/sustainability/activities'))
        .send({ type: 'Clothing reused' })
        .expect(201);
    }
    const summary = await user.auth(request(getApp()).get('/api/sustainability/summary')).expect(200);
    const reuseRegular = summary.body.data.achievements.find(
      (a: { id: string }) => a.id === 'reuse-regular',
    );
    expect(reuseRegular.unlocked).toBe(true);
    expect(reuseRegular.progress).toBe(10);
  });
});
