import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, fakeUpload, getApp, prisma, resetDatabase, type TestUser } from './helpers';

const listingPayload = (imageUrl: string, overrides: Record<string, unknown> = {}) => ({
  title: 'Oxford shirt for exchange',
  description: 'Worn twice, kept well. Looking for a swap.',
  category: 'Shirts',
  condition: 'Good',
  listingType: 'Exchange',
  location: 'Dhaka',
  images: [imageUrl],
  exchangePreference: 'Open to tops',
  ...overrides,
});

async function createListing(user: TestUser, overrides: Record<string, unknown> = {}) {
  const imageUrl = await fakeUpload(user.id);
  const response = await user
    .auth(request(getApp()).post('/api/marketplace/listings'))
    .send(listingPayload(imageUrl, overrides))
    .expect(201);
  return response.body.data;
}

/** A garment in the user's wardrobe, so a listing or a swap can point at something real. */
async function wardrobeItem(user: TestUser, name: string) {
  const imageUrl = await fakeUpload(user.id);
  const response = await user
    .auth(request(getApp()).post('/api/wardrobe'))
    .send({
      name,
      category: 'Shirts',
      color: 'Blue',
      colorFamily: 'Blue',
      pattern: 'Solid',
      style: ['Classic'],
      material: 'Cotton',
      condition: 'Good',
      imageUrl,
    })
    .expect(201);
  return response.body.data as { id: string; name: string };
}

describe('marketplace: listings, requests and transactions', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  /* ----------------------------- listings -------------------------------- */

  it('validates type-specific listing fields', async () => {
    const user = await createUser();
    const imageUrl = await fakeUpload(user.id);

    const noPrice = await user
      .auth(request(getApp()).post('/api/marketplace/listings'))
      .send(listingPayload(imageUrl, { listingType: 'Sale' }))
      .expect(400);
    expect(noPrice.body.message).toMatch(/price/i);

    const noExchangePref = await user
      .auth(request(getApp()).post('/api/marketplace/listings'))
      .send(listingPayload(imageUrl, { exchangePreference: '' }))
      .expect(400);
    expect(noExchangePref.body.message).toMatch(/exchange/i);

    const noRepairType = await user
      .auth(request(getApp()).post('/api/marketplace/listings'))
      .send(listingPayload(imageUrl, { listingType: 'Repair' }))
      .expect(400);
    expect(noRepairType.body.message).toMatch(/service/i);
  });

  it('rejects listing photos the server did not store', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).post('/api/marketplace/listings'))
      .send(listingPayload('https://evil.example.com/photo.jpg'))
      .expect(400);
    expect(response.body.message).toMatch(/uploaded/i);
  });

  it('only lets the owner edit, deactivate or delete a listing', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const listing = await createListing(owner);

    await stranger
      .auth(request(getApp()).patch(`/api/marketplace/listings/${listing.id}`))
      .send({ title: 'Hijacked title' })
      .expect(403);

    await stranger
      .auth(request(getApp()).patch(`/api/marketplace/listings/${listing.id}/status`))
      .send({ status: 'Inactive' })
      .expect(403);

    await stranger
      .auth(request(getApp()).delete(`/api/marketplace/listings/${listing.id}`))
      .expect(403);

    const stillActive = await request(getApp())
      .get(`/api/marketplace/listings/${listing.id}`)
      .expect(200);
    expect(stillActive.body.data.title).toBe('Oxford shirt for exchange');
    expect(stillActive.body.data.status).toBe('Active');
  });

  it('hides deactivated listings from the public list but keeps them for the owner', async () => {
    const owner = await createUser();
    const listing = await createListing(owner);

    await owner
      .auth(request(getApp()).patch(`/api/marketplace/listings/${listing.id}/status`))
      .send({ status: 'Inactive' })
      .expect(200);

    const publicList = await request(getApp()).get('/api/marketplace/listings').expect(200);
    expect(publicList.body.data.items.map((l: { id: string }) => l.id)).not.toContain(listing.id);

    const mine = await owner.auth(request(getApp()).get('/api/marketplace/listings/mine')).expect(200);
    expect(mine.body.data.map((l: { id: string }) => l.id)).toContain(listing.id);

    // A stranger gets a 404, the owner still resolves it.
    const stranger = await createUser();
    await stranger.auth(request(getApp()).get(`/api/marketplace/listings/${listing.id}`)).expect(404);
    await owner.auth(request(getApp()).get(`/api/marketplace/listings/${listing.id}`)).expect(200);
  });

  it('paginates and filters the public listing feed', async () => {
    await resetDatabase();
    const owner = await createUser();
    const imageUrl = await fakeUpload(owner.id);

    for (let index = 0; index < 5; index += 1) {
      await owner
        .auth(request(getApp()).post('/api/marketplace/listings'))
        .send(
          listingPayload(imageUrl, {
            title: `Listing number ${index}`,
            listingType: index % 2 === 0 ? 'Donation' : 'Exchange',
          }),
        )
        .expect(201);
    }

    const page = await request(getApp())
      .get('/api/marketplace/listings?page=1&pageSize=2')
      .expect(200);
    expect(page.body.data.items).toHaveLength(2);
    expect(page.body.data.pagination.total).toBe(5);
    expect(page.body.data.pagination.totalPages).toBe(3);

    const donations = await request(getApp())
      .get('/api/marketplace/listings?type=Donation')
      .expect(200);
    expect(donations.body.data.items.every((l: { listingType: string }) => l.listingType === 'Donation')).toBe(true);

    const search = await request(getApp())
      .get('/api/marketplace/listings?search=number%204')
      .expect(200);
    expect(search.body.data.items).toHaveLength(1);
  });

  /* ----------------------------- requests -------------------------------- */

  it('blocks a request on your own listing', async () => {
    const owner = await createUser();
    const listing = await createListing(owner);

    const response = await owner
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id, message: 'mine' })
      .expect(400);
    expect(response.body.message).toMatch(/your own listing/i);
  });

  it('prevents duplicate open requests but allows a retry after cancellation', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);

    const first = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id, message: 'Interested' })
      .expect(201);

    await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id, message: 'Again' })
      .expect(409);

    // Cancel, then the same user may ask again.
    await requester
      .auth(request(getApp()).post(`/api/requests/${first.body.data.id}/cancel`))
      .expect(200);

    await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id, message: 'Second try' })
      .expect(201);
  });

  it('shows the request to the requester and the owner, and nobody else', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const outsider = await createUser();
    const listing = await createListing(owner);

    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);

    const sent = await requester.auth(request(getApp()).get('/api/requests')).expect(200);
    expect(sent.body.data.sent).toHaveLength(1);
    expect(sent.body.data.received).toHaveLength(0);

    const received = await owner.auth(request(getApp()).get('/api/requests')).expect(200);
    expect(received.body.data.received).toHaveLength(1);
    expect(received.body.data.sent).toHaveLength(0);

    await outsider
      .auth(request(getApp()).get(`/api/requests/${created.body.data.id}`))
      .expect(403);

    // The owner is notified; the requester is not (they caused it).
    const ownerNotifications = await owner
      .auth(request(getApp()).get('/api/notifications'))
      .expect(200);
    expect(
      ownerNotifications.body.data.some((n: { type: string }) => n.type === 'request-received'),
    ).toBe(true);
  });

  it('only the owner may accept or decline', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);

    await requester
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(403);

    const accepted = await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);
    expect(accepted.body.data.status).toBe('Accepted');
  });

  it('refuses to accept twice or to complete a request directly', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);

    const directComplete = await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Completed' })
      .expect(400);
    expect(directComplete.body.message).toMatch(/transaction/i);

    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(409);
  });

  it('only the requester can cancel their pending request', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);

    await owner.auth(request(getApp()).post(`/api/requests/${created.body.data.id}/cancel`)).expect(403);

    const cancelled = await requester
      .auth(request(getApp()).post(`/api/requests/${created.body.data.id}/cancel`))
      .expect(200);
    expect(cancelled.body.data.status).toBe('Cancelled');
  });

  it('rejects requests on a listing that is not active', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);

    await owner
      .auth(request(getApp()).patch(`/api/marketplace/listings/${listing.id}/status`))
      .send({ status: 'Inactive' })
      .expect(200);

    const response = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(409);
    expect(response.body.message).toMatch(/not accepting/i);
  });

  /* --------------------------- transactions ------------------------------ */

  it('accepting creates an ACTIVE transaction and does not claim completion', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);

    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const transactions = await owner.auth(request(getApp()).get('/api/transactions')).expect(200);
    expect(transactions.body.data).toHaveLength(1);
    const transaction = transactions.body.data[0];
    expect(transaction.status).toBe('Active');
    expect(transaction.completedAt).toBeNull();

    // The listing is held, not completed.
    const listingNow = await request(getApp())
      .get(`/api/marketplace/listings/${listing.id}`)
      .expect(200);
    expect(listingNow.body.data.status).toBe('Pending');

    // No sustainability activity exists yet.
    const summary = await owner
      .auth(request(getApp()).get('/api/sustainability/summary'))
      .expect(200);
    expect(summary.body.data.exchanges).toBe(0);
  });

  it('completing writes exactly one activity, even if attempted twice', async () => {
    const owner = await createUser();
    const requester = await createUser();
    // Both sides of a swap bring a garment: the listing is linked to the owner's, the request offers
    // the requester's. Completing with one side empty is refused (see departed-garment-guards).
    const ownerItem = await wardrobeItem(owner, 'Owner swap shirt');
    const requesterItem = await wardrobeItem(requester, 'Requester swap shirt');
    const listing = await createListing(owner, { wardrobeItemId: ownerItem.id });
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id, offeredItemId: requesterItem.id })
      .expect(201);
    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const transactions = await owner.auth(request(getApp()).get('/api/transactions')).expect(200);
    const transactionId = transactions.body.data[0].id;

    const completed = await owner
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(200);
    expect(completed.body.data.status).toBe('Completed');
    expect(completed.body.data.completedAt).toBeTruthy();

    await owner
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(409);

    const activities = await owner
      .auth(request(getApp()).get('/api/sustainability/activities'))
      .expect(200);
    const exchanges = activities.body.data.filter(
      (a: { type: string }) => a.type === 'Exchange completed',
    );
    expect(exchanges).toHaveLength(1);

    const summary = await owner.auth(request(getApp()).get('/api/sustainability/summary')).expect(200);
    expect(summary.body.data.exchanges).toBe(1);

    // The request and listing reach their terminal states too.
    const requestDetail = await requester
      .auth(request(getApp()).get(`/api/requests/${created.body.data.id}`))
      .expect(200);
    expect(requestDetail.body.data.status).toBe('Completed');

    const listingNow = await request(getApp())
      .get(`/api/marketplace/listings/${listing.id}`)
      .expect(200);
    expect(listingNow.body.data.status).toBe('Completed');
  });

  it('outsiders cannot read or modify a transaction', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const outsider = await createUser();
    const listing = await createListing(owner);
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);
    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const transactions = await owner.auth(request(getApp()).get('/api/transactions')).expect(200);
    const transactionId = transactions.body.data[0].id;

    await outsider.auth(request(getApp()).get(`/api/transactions/${transactionId}`)).expect(403);
    await outsider
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(403);
  });

  it('cancelling a transaction returns the listing to the marketplace', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);
    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const transactions = await owner.auth(request(getApp()).get('/api/transactions')).expect(200);
    const transactionId = transactions.body.data[0].id;

    await owner
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Cancelled' })
      .expect(200);

    const listingNow = await request(getApp())
      .get(`/api/marketplace/listings/${listing.id}`)
      .expect(200);
    expect(listingNow.body.data.status).toBe('Active');
  });

  it('refuses to delete a listing with transaction history', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const listing = await createListing(owner);
    const created = await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);
    await owner
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const response = await owner
      .auth(request(getApp()).delete(`/api/marketplace/listings/${listing.id}`))
      .expect(409);
    expect(response.body.message).toMatch(/deactivate|history/i);
  });
});
