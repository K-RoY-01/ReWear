import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, fakeUpload, getApp, prisma, resetDatabase, type TestUser } from './helpers';

/**
 * A sale and a donation both hand a garment over. Only the exchange branch ever moved it: the
 * giver's wardrobe row was relabelled and the receiver got nothing, so the transaction recorded an
 * outcome that never reached the person it was for.
 *
 * These tests drive the real API — listing with a linked wardrobe item, request, acceptance,
 * completion — and then read the receiver's wardrobe back.
 */

const wardrobeItem = (imageUrl: string, name: string) => ({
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

const address = {
  recipientName: 'Nusrat Jahan',
  phone: '+8801712345678',
  addressLine1: 'House 12, Road 5, Dhanmondi',
  city: 'Dhaka',
};

async function garmentInWardrobe(user: TestUser, name: string) {
  const imageUrl = await fakeUpload(user.id);
  const response = await user
    .auth(request(getApp()).post('/api/wardrobe'))
    .send(wardrobeItem(imageUrl, name))
    .expect(201);
  return response.body.data as { id: string; name: string };
}

async function listingWithGarment(
  owner: TestUser,
  garmentId: string,
  overrides: Record<string, unknown>,
) {
  const imageUrl = await fakeUpload(owner.id);
  const response = await owner
    .auth(request(getApp()).post('/api/marketplace/listings'))
    .send({
      title: 'Handover test garment',
      description: 'Worn a few times, kept well.',
      category: 'Shirts',
      condition: 'Good',
      location: 'Dhaka',
      images: [imageUrl],
      wardrobeItemId: garmentId,
      ...overrides,
    })
    .expect(201);
  return response.body.data as { id: string };
}

describe('a completed sale or donation hands the garment over', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('gives the recipient the garment after a donation', async () => {
    const giver = await createUser({ name: 'Giver' });
    const recipient = await createUser({ name: 'Recipient' });
    const garment = await garmentInWardrobe(giver, 'Donated Wool Coat');
    const listing = await listingWithGarment(giver, garment.id, {
      listingType: 'Donation',
      donationNote: 'Happy to pass this on.',
    });

    const created = await recipient
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id, message: 'I would wear this constantly.' })
      .expect(201);

    await giver
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const transactions = await giver.auth(request(getApp()).get('/api/transactions')).expect(200);
    const transactionId = transactions.body.data[0].id as string;

    await giver
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(200);

    const received = await recipient.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    const names = received.body.data.map((item: { name: string }) => item.name);
    expect(names).toContain('Donated Wool Coat');

    const receivedItem = received.body.data.find(
      (item: { name: string }) => item.name === 'Donated Wool Coat',
    );
    expect(receivedItem.lifeCycleStatus).toBe('In wardrobe');

    // The giver's own row stays for history, but has left the wardrobe.
    const giverItems = await giver.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    const giverRow = giverItems.body.data.find((item: { id: string }) => item.id === garment.id);
    expect(giverRow.lifeCycleStatus).toBe('Donated');
    expect(giverItems.body.data.filter((item: { name: string }) => item.name === 'Donated Wool Coat'))
      .toHaveLength(1);
  });

  it('gives the buyer the garment after a sale', async () => {
    const seller = await createUser({ name: 'Seller' });
    const buyer = await createUser({ name: 'Buyer' });
    const garment = await garmentInWardrobe(seller, 'Sold Denim Jacket');
    const listing = await listingWithGarment(seller, garment.id, {
      listingType: 'Sale',
      price: 1800,
    });

    const purchase = await buyer
      .auth(request(getApp()).post(`/api/marketplace/listings/${listing.id}/purchase`))
      .send(address)
      .expect(201);
    const transactionId = purchase.body.data.transactionId as string;

    await seller
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(200);

    const received = await buyer.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    const bought = received.body.data.find(
      (item: { name: string }) => item.name === 'Sold Denim Jacket',
    );
    expect(bought).toBeDefined();
    expect(bought.lifeCycleStatus).toBe('In wardrobe');

    const sellerItems = await seller.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    const sellerRow = sellerItems.body.data.find((item: { id: string }) => item.id === garment.id);
    expect(sellerRow.lifeCycleStatus).toBe('Resold');
  });

  it('does not hand the same garment over twice', async () => {
    const giver = await createUser({ name: 'Repeat giver' });
    const recipient = await createUser({ name: 'Repeat recipient' });
    const garment = await garmentInWardrobe(giver, 'Twice Offered Scarf');
    const listing = await listingWithGarment(giver, garment.id, {
      listingType: 'Donation',
      donationNote: 'Second scarf.',
    });

    const created = await recipient
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.id })
      .expect(201);
    await giver
      .auth(request(getApp()).patch(`/api/requests/${created.body.data.id}/status`))
      .send({ status: 'Accepted' })
      .expect(200);

    const transactions = await giver.auth(request(getApp()).get('/api/transactions')).expect(200);
    const transactionId = transactions.body.data[0].id as string;

    await giver
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(200);

    // Completing again is refused, so the receiver cannot accumulate copies of one garment.
    await giver
      .auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`))
      .send({ status: 'Completed' })
      .expect(409);

    const received = await recipient.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(
      received.body.data.filter((item: { name: string }) => item.name === 'Twice Offered Scarf'),
    ).toHaveLength(1);
  });
});
