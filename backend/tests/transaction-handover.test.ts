import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, fakeUpload, getApp, prisma, resetDatabase, type TestUser } from './helpers';

/**
 * Handover, end to end.
 *
 * Two bugs are pinned here. A sale or donation never moved the garment — only an exchange did — so
 * the receiver's wardrobe stayed empty. And a sale closed the moment either side said it happened:
 * the buyer could mark an order delivered for the seller, and there was no way back.
 *
 * The flow these tests drive is: buyer books the delivery → seller marks it dispatched → buyer
 * confirms receipt, which is what closes the sale and hands the garment over. A buyer who declines
 * returns it instead, and the garment stays where it was.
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

/** A sale with the buyer's delivery already booked. Returns the transaction id. */
async function saleInProgress(seller: TestUser, buyer: TestUser, garmentName: string) {
  const garment = await garmentInWardrobe(seller, garmentName);
  const listing = await listingWithGarment(seller, garment.id, {
    listingType: 'Sale',
    price: 1800,
  });
  const purchase = await buyer
    .auth(request(getApp()).post(`/api/marketplace/listings/${listing.id}/purchase`))
    .send(address)
    .expect(201);

  return {
    garmentId: garment.id,
    listingId: listing.id,
    transactionId: purchase.body.data.transactionId as string,
  };
}

const setStatus = (user: TestUser, transactionId: string, status: string) =>
  user.auth(request(getApp()).patch(`/api/transactions/${transactionId}/status`)).send({ status });

describe('handover: a sale needs both sides', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('closes the sale only when the buyer confirms the dispatched order', async () => {
    const seller = await createUser({ name: 'Seller' });
    const buyer = await createUser({ name: 'Buyer' });
    const { transactionId } = await saleInProgress(seller, buyer, 'Sold Denim Jacket');

    // The buyer cannot close it before the seller has sent anything.
    const early = await setStatus(buyer, transactionId, 'Completed').expect(409);
    expect(early.body.message).toMatch(/not dispatched/i);

    const dispatched = await setStatus(seller, transactionId, 'Dispatched').expect(200);
    expect(dispatched.body.data.delivery.status).toBe('Dispatched');
    expect(dispatched.body.data.status).toBe('Active');

    // Nothing is collected or logged until the buyer confirms.
    const buyerWardrobeBefore = await buyer.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(buyerWardrobeBefore.body.data.map((item: { name: string }) => item.name)).not.toContain(
      'Sold Denim Jacket',
    );

    // The seller cannot confirm receipt on the buyer's behalf either.
    const bySeller = await setStatus(seller, transactionId, 'Completed').expect(403);
    expect(bySeller.body.message).toMatch(/buyer/i);

    const completed = await setStatus(buyer, transactionId, 'Completed').expect(200);
    expect(completed.body.data.status).toBe('Completed');
    expect(completed.body.data.delivery.status).toBe('Delivered');

    const received = await buyer.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    const bought = received.body.data.find(
      (item: { name: string }) => item.name === 'Sold Denim Jacket',
    );
    expect(bought).toBeDefined();
    expect(bought.lifeCycleStatus).toBe('In wardrobe');
  });

  it('returns the garment to the seller when the buyer declines a dispatched order', async () => {
    const seller = await createUser({ name: 'Seller' });
    const buyer = await createUser({ name: 'Buyer' });
    const { garmentId, listingId, transactionId } = await saleInProgress(
      seller,
      buyer,
      'Declined Linen Shirt',
    );

    await setStatus(seller, transactionId, 'Dispatched').expect(200);

    const declined = await setStatus(buyer, transactionId, 'Cancelled').expect(200);
    expect(declined.body.data.status).toBe('Cancelled');
    expect(declined.body.data.delivery.status).toBe('Returned');

    // The listing goes back up, and the seller still owns a wearable garment.
    const listing = await seller
      .auth(request(getApp()).get(`/api/marketplace/listings/${listingId}`))
      .expect(200);
    expect(listing.body.data.status).toBe('Active');

    const sellerItems = await seller.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    const sold = sellerItems.body.data.find((item: { id: string }) => item.id === garmentId);
    expect(sold.lifeCycleStatus).not.toBe('Resold');

    const buyerItems = await buyer.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(
      buyerItems.body.data.filter(
        (item: { name: string }) => item.name === 'Declined Linen Shirt',
      ),
    ).toHaveLength(0);
  });

  it('refuses to dispatch an order twice, or to dispatch a donation', async () => {
    const seller = await createUser({ name: 'Seller' });
    const buyer = await createUser({ name: 'Buyer' });
    const { transactionId } = await saleInProgress(seller, buyer, 'Twice Dispatched Tie');

    await setStatus(seller, transactionId, 'Dispatched').expect(200);
    const again = await setStatus(seller, transactionId, 'Dispatched').expect(409);
    expect(again.body.message).toMatch(/already gone out/i);

    // A donation is arranged face to face: it is completed in one step, not dispatched.
    const giver = await createUser({ name: 'Giver' });
    const recipient = await createUser({ name: 'Recipient' });
    const garment = await garmentInWardrobe(giver, 'Donated Wool Coat');
    const listing = await listingWithGarment(giver, garment.id, {
      listingType: 'Donation',
      donationNote: 'Happy to pass this on.',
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
    const donationId = transactions.body.data[0].id as string;

    await setStatus(giver, donationId, 'Dispatched').expect(400);
    await setStatus(giver, donationId, 'Completed').expect(200);

    const received = await recipient.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(received.body.data.map((item: { name: string }) => item.name)).toContain(
      'Donated Wool Coat',
    );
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

    await setStatus(giver, transactionId, 'Completed').expect(200);
    await setStatus(giver, transactionId, 'Completed').expect(409);

    const received = await recipient.auth(request(getApp()).get('/api/wardrobe')).expect(200);
    expect(
      received.body.data.filter((item: { name: string }) => item.name === 'Twice Offered Scarf'),
    ).toHaveLength(1);
  });
});
