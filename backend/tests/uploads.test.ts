import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, getApp, prisma, resetDatabase } from './helpers';

/** A 1x1 transparent WebP, the smallest valid image we accept. */
const WEBP_BASE64 =
  'UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';
const webpBuffer = Buffer.from(WEBP_BASE64, 'base64');

describe('image uploads', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('requires a session', async () => {
    await request(getApp())
      .post('/api/uploads/image')
      .attach('image', webpBuffer, { filename: 'tiny.webp', contentType: 'image/webp' })
      .expect(401);
  });

  it('stores an image and returns an origin-relative URL', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).post('/api/uploads/image'))
      .attach('image', webpBuffer, { filename: 'tiny.webp', contentType: 'image/webp' })
      .expect(201);

    const asset = response.body.data;
    expect(asset.url).toMatch(/^\/uploads\//);
    expect(asset.provider).toBe('local');
    // Relative URLs keep the app portable: the client resolves them against the
    // origin it reached the API on.
    expect(asset.url).not.toMatch(/^https?:/);

    const record = await prisma.uploadAsset.findFirstOrThrow({ where: { userId: user.id } });
    expect(record.url).toBe(asset.url);
  });

  it('rejects a file that is not an image', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).post('/api/uploads/image'))
      .attach('image', Buffer.from('not an image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(415);

    expect(response.body.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    expect(response.body.message).toMatch(/JPG, PNG, WebP or AVIF/i);
  });

  it('rejects an image over the size limit', async () => {
    const user = await createUser();
    const tooBig = Buffer.alloc(6 * 1024 * 1024 + 1024, 1);
    const response = await user
      .auth(request(getApp()).post('/api/uploads/image'))
      .attach('image', tooBig, { filename: 'huge.webp', contentType: 'image/webp' })
      .expect(413);

    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
    expect(response.body.message).toMatch(/too large/i);
    expect(response.body.message).toMatch(/MB/i);
  });
});
