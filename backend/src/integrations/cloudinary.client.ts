/**
 * Image storage.
 *
 * Cloudinary is used when credentials exist. Otherwise uploads are written to
 * `uploads/` on the server and served from `/uploads/...`, which keeps local
 * development fully functional without an account. The database records which
 * provider stored each asset so cleanup is always possible.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { uploadFailed } from '../utils/errors';

export interface StoredImage {
  url: string;
  publicId: string | null;
  provider: 'cloudinary' | 'local';
  bytes: number;
  mimeType: string;
}

const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

if (config.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

export const uploadsRoot = path.resolve(process.cwd(), config.uploads.dir);

async function storeLocally(
  buffer: Buffer,
  mimeType: string,
  folder: string,
): Promise<StoredImage> {
  const extension = EXTENSION[mimeType] ?? 'jpg';
  const filename = `${Date.now()}-${randomBytes(8).toString('hex')}.${extension}`;
  const directory = path.join(uploadsRoot, folder);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), buffer);

  return {
    // Origin-relative by default; the frontend resolves it against the API
    // origin (see resolveAssetUrl). PUBLIC_BASE_URL makes it absolute.
    url: `${config.publicBaseUrl}/${config.uploads.dir}/${folder}/${filename}`,
    publicId: `${folder}/${filename}`,
    provider: 'local',
    bytes: buffer.length,
    mimeType,
  };
}

export async function uploadImage(
  buffer: Buffer,
  mimeType: string,
  options: { folder?: string; userId: string },
): Promise<StoredImage> {
  const folder = `${config.cloudinary.folder}/${options.folder ?? 'misc'}/${options.userId}`;

  if (!config.cloudinary.enabled) {
    return storeLocally(buffer, mimeType, `${options.folder ?? 'misc'}/${options.userId}`);
  }

  try {
    const result = await new Promise<{ secure_url: string; public_id: string; bytes: number }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder,
            resource_type: 'image',
            allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'avif'],
            transformation: [{ width: 1600, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
          },
          (error, uploaded) => {
            if (error || !uploaded) return reject(error ?? new Error('empty response'));
            return resolve(uploaded as { secure_url: string; public_id: string; bytes: number });
          },
        );
        stream.end(buffer);
      },
    );

    return {
      url: result.secure_url,
      publicId: result.public_id,
      provider: 'cloudinary',
      bytes: result.bytes ?? buffer.length,
      mimeType,
    };
  } catch (error) {
    logger.error({ err: error }, 'cloudinary upload failed');
    throw uploadFailed('That image could not be stored. Please try a smaller file or try again.');
  }
}

export async function deleteImage(publicId: string | null, provider: string): Promise<void> {
  if (!publicId) return;

  if (provider === 'cloudinary' && config.cloudinary.enabled) {
    try {
      await cloudinary.uploader.destroy(publicId);
    } catch (error) {
      logger.warn({ err: error, publicId }, 'cloudinary delete failed');
    }
    return;
  }

  if (provider === 'local') {
    try {
      await unlink(path.join(uploadsRoot, publicId));
    } catch {
      /* already gone — nothing to clean up */
    }
  }
}
