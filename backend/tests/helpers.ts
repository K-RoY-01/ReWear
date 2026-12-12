/**
 * Test helpers: a fresh app instance, disposable users, and token handling.
 *
 * Each test signs up its own users so suites never depend on execution order.
 */
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

let app: Express | null = null;

export function getApp(): Express {
  if (!app) app = createApp();
  return app;
}

let counter = 0;

export interface TestUser {
  id: string;
  email: string;
  password: string;
  token: string;
  auth: (req: request.Test) => request.Test;
}

export async function createUser(overrides: { name?: string } = {}): Promise<TestUser> {
  const suffix = `${Date.now().toString(36)}${(counter += 1)}`;
  const email = `test-${suffix}@rewear.test`;
  const password = 'rewear123';

  const response = await request(getApp())
    .post('/api/auth/register')
    .send({ name: overrides.name ?? `Test ${suffix}`, email, password })
    .expect(201);

  const token = response.body.data.token as string;
  return {
    id: response.body.data.user.id,
    email,
    password,
    token,
    auth: (req) => req.set('Authorization', `Bearer ${token}`),
  };
}

export async function resetDatabase() {
  // Order matters only for Restrict relations; Cascade handles the rest.
  await prisma.sustainabilityActivity.deleteMany();
  await prisma.circularTransaction.deleteMany();
  await prisma.marketplaceRequest.deleteMany();
  await prisma.marketplaceListing.deleteMany();
  await prisma.outfitItem.deleteMany();
  await prisma.savedOutfit.deleteMany();
  await prisma.outfitRecommendation.deleteMany();
  await prisma.wearEvent.deleteMany();
  await prisma.clothingAnalysis.deleteMany();
  await prisma.donationRecord.deleteMany();
  await prisma.repairRecord.deleteMany();
  await prisma.clothingItem.deleteMany();
  await prisma.appNotification.deleteMany();
  await prisma.uploadAsset.deleteMany();
  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
}

/**
 * Creates an upload record so tests can use an image URL the API will accept
 * (the wardrobe/listing endpoints refuse URLs the server did not record).
 */
export async function fakeUpload(userId: string, url?: string) {
  const assetUrl = url ?? `/uploads/test/${userId}-${Date.now()}.webp`;

  /*
   * Write a real (tiny) file as well as the database row. The AI path reads the
   * bytes off disk, so a row pointing at a missing file would exercise a
   * different failure than the one a test usually means to cover.
   */
  if (assetUrl.startsWith('/uploads/')) {
    const { mkdir, writeFile } = await import('node:fs/promises');
    const path = await import('node:path');
    const absolute = path.resolve(process.cwd(), assetUrl.replace(/^\//, ''));
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, Buffer.from('RIFFxxxxWEBPVP8 ', 'binary'));
  }

  await prisma.uploadAsset.create({
    data: {
      userId,
      url: assetUrl,
      publicId: assetUrl.replace(/^\//, ''),
      provider: 'local',
      purpose: 'wardrobe',
      bytes: 1000,
      mimeType: 'image/webp',
    },
  });
  return assetUrl;
}

export const validClothingPayload = (imageUrl: string, name = 'Oxford Shirt') => ({
  name,
  category: 'Shirts',
  color: 'White',
  colorFamily: 'White',
  pattern: 'Solid',
  style: ['Classic'],
  condition: 'Good',
  imageUrl,
});

export async function createWardrobeItem(user: TestUser, name: string, extra: object = {}) {
  const imageUrl = await fakeUpload(user.id);
  const response = await user
    .auth(request(getApp()).post('/api/wardrobe'))
    .send({ ...validClothingPayload(imageUrl, name), ...extra })
    .expect(201);
  return response.body.data;
}

export { prisma };
