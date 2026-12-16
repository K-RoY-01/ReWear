import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, fakeUpload, getApp, prisma, resetDatabase, type TestUser } from './helpers';

/**
 * Two holes found by walking the demo.
 *
 * 1. An exchange request could be sent with nothing offered. Once accepted and completed, the
 *    requester took the owner's garment, the owner received nothing, and their own item was retired —
 *    a swap that emptied one wardrobe.
 * 2. A garment that had already been sold, swapped, donated or recycled could still be logged as worn
 *    and listed again. The row survives in the wardrobe because it carries the history, but nothing
 *    checked whether the user still owned the thing.
 */

const itemPayload = (imageUrl: string, name: string) => ({
  name,
  category: 'Shirts',
  color: 'Blue',
  colorFamily: 'Blue',
  pattern: 'Solid',
  style: ['Classic'],
  material: 'Cotton',
  condition: 'Good',
  imageUrl,
});

async function garment(user: TestUser, name: string) {
  const imageUrl = await fakeUpload(user.id);
  const response = await user
    .auth(request(getApp()).post('/api/wardrobe'))
    .send(itemPayload(imageUrl, name))
    .expect(201);
  return response.body.data as { id: string; name: string };
}

async function listing(user: TestUser, overrides: Record<string, unknown> = {}) {
  const imageUrl = await fakeUpload(user.id);
  const response = await user
    .auth(request(getApp()).post('/api/marketplace/listings'))
    .send({
      title: 'Oxford shirt',
      description: 'Worn twice, kept well.',
      category: 'Shirts',
      condition: 'Good',
      listingType: 'Exchange',
      location: 'Dhaka',
      images: [imageUrl],
      exchangePreference: 'Open to tops',
      ...overrides,
    })
    .expect(201);
  return response.body.data as { id: string };
}

describe('guards around garments that have left the wardrobe', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('refuses to complete an exchange where one side brought nothing', async () => {
    const owner = await createUser({ name: 'Owner' });
    const requester = await createUser({ name: 'Requester' });
    const ownerItem = await garment(owner, 'Owner swap shirt');
    const swap = await listing(owner, { wardrobeItemId: ownerItem.id });

    // A request with no garment offered is allowed to exist — it is a message, not a commitment.
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: swap.id, message: 'Would love this.' })
      .expect(201);

    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const transactions = await owner.auth(request(getApp()).get('/api/transactions')).expect(200);
    const transactionId = transactions.body.data[0].id as string;

    const refused = await owner
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(409);
    expect(refused.body.message).toMatch(/cannot be completed|garment from each side/i);

    // Nobody's wardrobe changed, so the owner still has the garment they listed.
    const mine = await owner.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(mine.body.data.find((row: { id: string }) => row.id === ownerItem.id).lifeCycleStatus).not.toBe(
      'Exchanged',
    );
  });

  it('accepts an exchange request once a garment is offered', async () => {
    const owner = await createUser({ name: 'Owner' });
    const requester = await createUser({ name: 'Requester' });
    const swap = await listing(owner);
    const offered = await garment(requester, 'Offered cotton shirt');

    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: swap.id, message: 'Swap for this?', offeredItemId: offered.id })
      .expect(201);

    expect(created.body.data.offeredItemId).toBe(offered.id);
  });

  it('refuses to log a wear on a garment that has left the wardrobe', async () => {
    const user = await createUser({ name: 'Wearer' });
    const item = await garment(user, 'Sold denim jeans');

    await user
      .auth(request(getApp()).patch(`/api/wardrobe/${item.id}`))
      .send({ lifeCycleStatus: 'Resold' })
      .expect(200);

    const refused = await user
      .auth(request(getApp()).post(`/api/wardrobe/${item.id}/wear`))
      .send({})
      .expect(400);
    expect(refused.body.message).toMatch(/left your wardrobe/i);

    const after = await user.auth(request(getApp()).get(`/api/wardrobe/${item.id}`)).expect(200);
    expect(after.body.data.wearCount).toBe(0);
  });

  it('still logs a wear on a garment the user owns', async () => {
    const user = await createUser({ name: 'Wearer' });
    const item = await garment(user, 'Kept denim jeans');

    const worn = await user
      .auth(request(getApp()).post(`/api/wardrobe/${item.id}/wear`))
      .send({})
      .expect(200);
    expect(worn.body.data.wearCount).toBe(1);
  });

  it('refuses to list a garment that has already left the wardrobe', async () => {
    const user = await createUser({ name: 'Lister' });
    const item = await garment(user, 'Donated wool coat');

    await user
      .auth(request(getApp()).patch(`/api/wardrobe/${item.id}`))
      .send({ lifeCycleStatus: 'Donated' })
      .expect(200);

    const imageUrl = await fakeUpload(user.id);
    const refused = await user
      .auth(request(getApp()).post('/api/marketplace/listings'))
      .send({
        title: 'Donated wool coat',
        description: 'Listing it again by mistake.',
        category: 'Shirts',
        condition: 'Good',
        listingType: 'Donation',
        location: 'Dhaka',
        images: [imageUrl],
        donationNote: 'Free to a good home.',
        wardrobeItemId: item.id,
      })
      .expect(400);

    expect(refused.body.message).toMatch(/left your wardrobe/i);

    const listings = await user.auth(request(getApp()).get('/api/marketplace/listings')).expect(200);
    expect(
      listings.body.data.items.filter((row: { title: string }) => row.title === 'Donated wool coat'),
    ).toHaveLength(0);
  });
});
