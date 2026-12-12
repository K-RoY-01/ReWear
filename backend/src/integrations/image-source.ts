/**
 * Turns a stored image reference into something the AI provider can actually
 * fetch.
 *
 * The provider runs on its own servers, so a `http://localhost:5000/uploads/...`
 * URL is unreachable to it — a mistake that only shows up at runtime, as a
 * generic "could not read that image" 400. Anything we host ourselves is read
 * from disk and inlined as a base64 data URL instead; genuinely public URLs
 * (Cloudinary, or a self-hosted public base URL) are passed through untouched.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/env';
import { logger } from '../utils/logger';

const MIME_BY_EXTENSION: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

/** Mounted with express.static in app.ts. */
const LOCAL_MOUNTS: Record<string, string> = {
  '/uploads': path.resolve(process.cwd(), config.uploads.dir),
  '/seed': path.resolve(process.cwd(), 'public', 'seed'),
};

/** Hosts that only resolve on this machine — never reachable by a third party. */
const PRIVATE_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|169\.254\.\d+\.\d+)$/i;

function isPrivateHost(url: string): boolean {
  try {
    return PRIVATE_HOST.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** Reduces absolute URLs pointing at our own storage back to their path. */
function toLocalPath(imageUrl: string): string | null {
  const direct = Object.keys(LOCAL_MOUNTS).find((mount) => imageUrl.startsWith(`${mount}/`));
  if (direct) return imageUrl;

  if (/^https?:\/\//i.test(imageUrl)) {
    const { pathname, hostname } = new URL(imageUrl);
    const ourHost = config.publicBaseUrl ? new URL(config.publicBaseUrl).hostname : '';
    const ours = isPrivateHost(imageUrl) || (ourHost && hostname === ourHost);
    if (ours) {
      const mount = Object.keys(LOCAL_MOUNTS).find((key) => pathname.startsWith(`${key}/`));
      if (mount) return pathname;
    }
  }
  return null;
}

export interface ProviderImage {
  /** A public https URL, or a data: URL. */
  url: string;
  /** How it was resolved — useful in logs and tests. */
  mode: 'public-url' | 'inline';
}

export async function toProviderImageUrl(imageUrl: string): Promise<ProviderImage> {
  const localPath = toLocalPath(imageUrl);

  // Not ours and publicly reachable: hand it straight to the provider.
  if (!localPath) {
    return { url: imageUrl, mode: 'public-url' };
  }

  const mount = Object.keys(LOCAL_MOUNTS).find((key) => localPath.startsWith(`${key}/`))!;
  const root = LOCAL_MOUNTS[mount];
  const relative = decodeURIComponent(localPath.slice(mount.length + 1));

  // Resolve, then confirm the result is still inside the mount: a crafted URL
  // such as /uploads/../../.env must never be readable.
  const absolute = path.resolve(root, relative);
  if (absolute !== root && !absolute.startsWith(`${root}${path.sep}`)) {
    throw new Error('Refusing to read an image outside the storage directory.');
  }

  const buffer = await fs.readFile(absolute);
  const mime = MIME_BY_EXTENSION[path.extname(absolute).toLowerCase()] ?? 'application/octet-stream';

  logger.debug({ mount, bytes: buffer.byteLength, mime }, 'inlining local image for AI provider');

  return {
    url: `data:${mime};base64,${buffer.toString('base64')}`,
    mode: 'inline',
  };
}
