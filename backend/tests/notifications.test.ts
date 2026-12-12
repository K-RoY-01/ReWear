import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, fakeUpload, getApp, prisma, resetDatabase } from './helpers';

describe('notifications', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('tracks unread counts and marks one or all as read', async () => {
    const user = await createUser();

    const initial = await user.auth(request(getApp()).get('/api/notifications/unread-count')).expect(200);
    expect(initial.body.data.count).toBe(0);

    await prisma.appNotification.createMany({
      data: [
        { userId: user.id, type: 'SYSTEM', title: 'One', message: 'First' },
        { userId: user.id, type: 'SYSTEM', title: 'Two', message: 'Second' },
      ],
    });

    const count = await user.auth(request(getApp()).get('/api/notifications/unread-count')).expect(200);
    expect(count.body.data.count).toBe(2);

    const list = await user.auth(request(getApp()).get('/api/notifications')).expect(200);
    const firstId = list.body.data[0].id;

    await user.auth(request(getApp()).patch(`/api/notifications/${firstId}/read`)).expect(200);
    const afterOne = await user.auth(request(getApp()).get('/api/notifications/unread-count')).expect(200);
    expect(afterOne.body.data.count).toBe(1);

    await user.auth(request(getApp()).patch('/api/notifications/read-all')).expect(200);
    const afterAll = await user.auth(request(getApp()).get('/api/notifications/unread-count')).expect(200);
    expect(afterAll.body.data.count).toBe(0);
  });

  it("cannot read or delete another user's notification", async () => {
    const owner = await createUser();
    const stranger = await createUser();

    const created = await prisma.appNotification.create({
      data: { userId: owner.id, type: 'SYSTEM', title: 'Private', message: 'Mine' },
    });

    await stranger.auth(request(getApp()).patch(`/api/notifications/${created.id}/read`)).expect(404);
    await stranger.auth(request(getApp()).delete(`/api/notifications/${created.id}`)).expect(404);

    const stillThere = await prisma.appNotification.findUnique({ where: { id: created.id } });
    expect(stillThere).not.toBeNull();
  });

  it('creates a notification for the listing owner when a request arrives', async () => {
    const owner = await createUser();
    const requester = await createUser();
    const imageUrl = await fakeUpload(owner.id);

    const listing = await owner
      .auth(request(getApp()).post('/api/marketplace/listings'))
      .send({
        title: 'Notification trigger listing',
        description: 'A listing used to check notifications end to end.',
        category: 'Shirts',
        condition: 'Good',
        listingType: 'Exchange',
        location: 'Dhaka',
        images: [imageUrl],
        exchangePreference: 'Anything',
      })
      .expect(201);

    await requester
      .auth(request(getApp()).post('/api/requests'))
      .send({ listingId: listing.body.data.id })
      .expect(201);

    const notifications = await owner.auth(request(getApp()).get('/api/notifications')).expect(200);
    expect(notifications.body.data).toHaveLength(1);
    expect(notifications.body.data[0].type).toBe('request-received');
    expect(notifications.body.data[0].read).toBe(false);

    // The requester's own inbox stays empty: you are not notified of your action.
    const requesterInbox = await requester.auth(request(getApp()).get('/api/notifications')).expect(200);
    expect(requesterInbox.body.data).toHaveLength(0);
  });
});
