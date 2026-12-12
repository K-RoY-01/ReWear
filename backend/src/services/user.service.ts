import { prisma } from '../config/prisma';
import { notFound } from '../utils/errors';
import { serializeUser } from '../utils/serializers';
import { categoryMap, stylePreferenceMap } from '../utils/enums';
import type { User } from '../types/api';

export async function getProfile(userId: string): Promise<User> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('That account no longer exists.');
  return serializeUser(user);
}

export interface ProfilePatch {
  name?: string;
  location?: string;
  bio?: string;
  avatarUrl?: string;
}

export async function updateProfile(userId: string, patch: ProfilePatch): Promise<User> {
  if (patch.avatarUrl) {
    // Avatars must be images the user uploaded themselves.
    const asset = await prisma.uploadAsset.findFirst({
      where: { userId, url: patch.avatarUrl },
      select: { id: true, publicId: true },
    });
    if (!asset) throw notFound('Upload that image through ReWear first.');
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.location !== undefined ? { location: patch.location.trim() } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio.trim() || null } : {}),
      ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
    },
  });
  return serializeUser(user);
}

export interface PreferencesPatch {
  fashionInterests?: string[];
  preferredCategories?: string[];
  preferredStyles?: string[];
  sustainabilityInterests?: string[];
  climate?: string;
  onboardingComplete?: boolean;
  notifications?: {
    requests?: boolean;
    listings?: boolean;
    sustainability?: boolean;
    productUpdates?: boolean;
    emailDigest?: boolean;
  };
}

export async function updatePreferences(userId: string, patch: PreferencesPatch) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(patch.fashionInterests !== undefined ? { fashionInterests: patch.fashionInterests } : {}),
      ...(patch.preferredCategories !== undefined
        ? { preferredCategories: patch.preferredCategories.map((c) => categoryMap.toDb(c)) }
        : {}),
      ...(patch.preferredStyles !== undefined
        ? { preferredStyles: patch.preferredStyles.map((s) => stylePreferenceMap.toDb(s)) }
        : {}),
      ...(patch.sustainabilityInterests !== undefined
        ? { sustainabilityInterests: patch.sustainabilityInterests }
        : {}),
      ...(patch.climate !== undefined ? { climate: patch.climate } : {}),
      ...(patch.onboardingComplete !== undefined
        ? { onboardingComplete: patch.onboardingComplete }
        : {}),
      ...(patch.notifications?.requests !== undefined
        ? { notifyRequests: patch.notifications.requests }
        : {}),
      ...(patch.notifications?.listings !== undefined
        ? { notifyListings: patch.notifications.listings }
        : {}),
      ...(patch.notifications?.sustainability !== undefined
        ? { notifySustainability: patch.notifications.sustainability }
        : {}),
      ...(patch.notifications?.productUpdates !== undefined
        ? { notifyProductUpdates: patch.notifications.productUpdates }
        : {}),
      ...(patch.notifications?.emailDigest !== undefined
        ? { notifyEmailDigest: patch.notifications.emailDigest }
        : {}),
    },
  });

  return serializeUser(user).preferences;
}
