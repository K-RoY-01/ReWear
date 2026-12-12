/**
 * Image handling.
 *
 * Order of preference:
 *  1. API mode — POST the file to the backend, which stores it in Cloudinary
 *     (or on disk when Cloudinary is not configured) and returns a URL the
 *     server has recorded against this user. Only such URLs are accepted by the
 *     wardrobe/listing endpoints, so client-side uploads cannot be spoofed.
 *  2. Cloudinary direct upload — only for demo mode with a public unsigned
 *     preset configured.
 *  3. Local data URL — demo mode without any backend, so the flow still works.
 */
import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { endpoints } from '@/services/http/endpoints';

export interface UploadResult {
  url: string;
  provider: 'backend' | 'cloudinary' | 'local';
  /** True when the image lives only in this browser (demo mode). */
  localOnly: boolean;
}

export type UploadPurpose = 'wardrobe' | 'listing' | 'avatar' | 'analysis';

export class ImageValidationError extends Error {}

export function validateImageFile(file: File): string | null {
  if (!(config.upload.acceptedTypes as readonly string[]).includes(file.type)) {
    return 'That file type is not supported. Use a JPG, PNG, WebP or AVIF image.';
  }
  if (file.size > config.upload.maxBytes) {
    const mb = (config.upload.maxBytes / (1024 * 1024)).toFixed(0);
    return `That image is too large. Please choose a file under ${mb} MB.`;
  }
  return null;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new ImageValidationError('We could not read that image.'));
    reader.readAsDataURL(file);
  });
}

/** Downscale + re-encode so data-URL demo images stay small in localStorage. */
async function compressToDataUrl(file: File, maxEdge = 1100, quality = 0.82): Promise<string> {
  const dataUrl = await readAsDataUrl(file);
  try {
    const image = await loadImage(dataUrl);

    const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return dataUrl;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImageValidationError('That image could not be decoded.'));
    img.src = src;
  });
}

/** Longest edge kept when re-encoding before upload. Enough detail for analysis, a fraction of the bytes. */
const UPLOAD_MAX_EDGE = 1600;
const UPLOAD_JPEG_QUALITY = 0.85;
const COMPRESS_ABOVE_BYTES = 500 * 1024;

/**
 * Phone photos are 3-6 MB. The API stores exactly what it receives, and the analysis step inlines the
 * stored file as a base64 data URL for the AI provider — so a 4 MB photo becomes ~5.5 MB of request
 * body and adds seconds to every analysis, sometimes pushing it past the client's timeout.
 * Re-encode anything over 500 KB to a 1600 px JPEG before it is uploaded. Failure to compress is not
 * failure to upload: the original is sent instead.
 */
async function shrinkForUpload(file: File): Promise<File> {
  if (typeof document === 'undefined' || file.size <= COMPRESS_ABOVE_BYTES) return file;
  try {
    const image = await loadImage(await readAsDataUrl(file));
    const scale = Math.min(1, UPLOAD_MAX_EDGE / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // Flat white behind the image so a transparent PNG does not turn black when it becomes a JPEG.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', UPLOAD_JPEG_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, '');
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export async function uploadImage(
  file: File,
  purpose: UploadPurpose = 'wardrobe',
): Promise<UploadResult> {
  const error = validateImageFile(file);
  if (error) throw new ImageValidationError(error);

  // 1. Backend-managed upload (API mode).
  if (!config.isDemo) {
    const body = new FormData();
    body.append('image', await shrinkForUpload(file));
    const stored = await apiClient.upload<{ url: string }>(
      `${endpoints.uploads.image}?purpose=${purpose}`,
      body,
    );
    return { url: resolveAssetUrl(stored.url), provider: 'backend', localOnly: false };
  }

  // 2. Direct Cloudinary upload (demo mode with an unsigned preset).
  if (config.cloudinary.enabled) {
    const form = new FormData();
    form.append('file', file);
    form.append('upload_preset', config.cloudinary.uploadPreset);
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${config.cloudinary.cloudName}/image/upload`,
      { method: 'POST', body: form },
    );
    if (!response.ok) {
      throw new ImageValidationError(
        'Cloudinary upload failed. Falling back is not automatic — please retry or use a smaller file.',
      );
    }
    const payload = (await response.json()) as { secure_url?: string };
    if (!payload.secure_url) throw new ImageValidationError('Cloudinary did not return an image URL.');
    return { url: payload.secure_url, provider: 'cloudinary', localOnly: false };
  }

  const url = await compressToDataUrl(file);
  return { url, provider: 'local', localOnly: true };
}

/** Data URLs are stored in localStorage; anything larger is rejected early. */
export const isDataUrl = (url: string) => url.startsWith('data:');
