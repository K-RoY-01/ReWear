import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { toProviderImageUrl } from '../src/integrations/image-source';
import { prisma } from '../src/config/prisma';

/**
 * The AI provider runs on its own infrastructure, so anything we host has to be
 * inlined before it is sent. This was a real defect: a `localhost` URL is
 * unreachable to the provider and surfaced only as a vague "could not read that
 * image" error at runtime.
 */
describe('provider image resolution', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('inlines a locally stored upload as a base64 data URL', async () => {
    // Create a real file in the uploads directory, exactly as the uploader would.
    const dir = path.resolve(process.cwd(), 'uploads', 'test');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, 'provider-test.webp');
    await fs.writeFile(file, Buffer.from('RIFFxxxxWEBPVP8 ', 'binary'));

    const result = await toProviderImageUrl('/uploads/test/provider-test.webp');

    expect(result.mode).toBe('inline');
    expect(result.url.startsWith('data:image/webp;base64,')).toBe(true);
    // The payload must decode back to the bytes on disk.
    const decoded = Buffer.from(result.url.split(',')[1]!, 'base64').toString('binary');
    expect(decoded).toBe('RIFFxxxxWEBPVP8 ');

    await fs.rm(file, { force: true });
  });

  it('inlines a seeded image served from /seed', async () => {
    const result = await toProviderImageUrl('/seed/wardrobe-oxford-shirt.webp');
    expect(result.mode).toBe('inline');
    expect(result.url.startsWith('data:image/webp;base64,')).toBe(true);
    expect(result.url.length).toBeGreaterThan(1000);
  });

  it('treats a localhost absolute URL as local, not public', async () => {
    const result = await toProviderImageUrl(
      'http://localhost:5000/uploads/test/provider-test.webp',
    ).catch((error) => error as Error);

    // The file was removed above, so either it inlined (file present) or it
    // failed to read — what matters is that it did NOT pass a localhost URL
    // through to the provider.
    if (result instanceof Error) {
      expect(result.message).toMatch(/ENOENT|no such file/i);
    } else {
      expect(result.mode).toBe('inline');
    }
  });

  it('passes a genuinely public URL straight through', async () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/sample.jpg';
    const result = await toProviderImageUrl(url);
    expect(result).toEqual({ url, mode: 'public-url' });
  });

  it('refuses to read outside the storage directory', async () => {
    await expect(toProviderImageUrl('/uploads/../../.env')).rejects.toThrow(
      /outside the storage directory|ENOENT/i,
    );
  });
});
