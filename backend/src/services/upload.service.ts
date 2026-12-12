import { prisma } from '../config/prisma';
import { badRequest, notFound } from '../utils/errors';
import { deleteImage, uploadImage } from '../integrations/cloudinary.client';

export type UploadPurpose = 'wardrobe' | 'listing' | 'avatar' | 'analysis';

export async function storeImage(
  userId: string,
  file: { buffer: Buffer; mimetype: string; size: number },
  purpose: UploadPurpose,
) {
  const stored = await uploadImage(file.buffer, file.mimetype, { folder: purpose, userId });

  const asset = await prisma.uploadAsset.create({
    data: {
      userId,
      url: stored.url,
      publicId: stored.publicId,
      provider: stored.provider,
      purpose,
      bytes: stored.bytes,
      mimeType: file.mimetype,
    },
    select: { id: true, url: true, publicId: true, provider: true, purpose: true },
  });

  return asset;
}

/**
 * Only images the user uploaded may be deleted, and only when nothing depends
 * on them — otherwise the record would break silently.
 */
export async function removeImage(userId: string, url: string) {
  const asset = await prisma.uploadAsset.findFirst({ where: { userId, url } });
  if (!asset) throw notFound('That image is not one of your uploads.');

  const [wardrobeUse, listingUse] = await Promise.all([
    prisma.clothingItem.count({ where: { userId, imageUrl: url } }),
    prisma.marketplaceListing.count({ where: { ownerId: userId, imageUrls: { has: url } } }),
  ]);

  if (wardrobeUse > 0 || listingUse > 0) {
    throw badRequest('That image is still used by a wardrobe item or listing.');
  }

  await deleteImage(asset.publicId, asset.provider);
  await prisma.uploadAsset.delete({ where: { id: asset.id } });
}
