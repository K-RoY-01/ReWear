import { config } from '@/constants/config';
import { apiClient, resolveAssetUrl } from '@/lib/api-client';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type { NotificationPreferences, User, UserPreferences } from '@/types';

export const userService = {
  async getProfile(): Promise<User | null> {
    if (!config.isDemo) return resolveAssetUrl(await apiClient.get<User>(endpoints.users.me));
    await latency();
    return writeDb((db) => db.users.find((user) => user.id === currentUserId()) ?? null);
  },

  async updateProfile(patch: Partial<Pick<User, 'name' | 'email' | 'location' | 'bio' | 'avatarUrl'>>): Promise<User> {
    if (!config.isDemo) {
      return resolveAssetUrl(await apiClient.patch<User>(endpoints.users.me, patch));
    }
    await latency();
    return writeDb((db) => {
      const user = db.users.find((entry) => entry.id === currentUserId());
      if (!user) throw new Error('Your profile could not be found.');

      /*
       * Demo mode used to save the email while the API silently dropped it, so the two modes
       * disagreed about what a "saved" profile means. These are now the same rules: lower-cased, and
       * unique across accounts — an email is how the account signs in.
       */
      const email = patch.email?.trim().toLowerCase();
      if (email) {
        if (!email.includes('@') || email.length < 5) {
          throw new Error('Enter a valid email address.');
        }
        const taken = db.users.find(
          (entry) => entry.id !== user.id && entry.email.toLowerCase() === email,
        );
        if (taken) throw new Error('That email address already belongs to another ReWear account.');
      }

      Object.assign(user, { ...patch, ...(email ? { email } : {}) });
      return { ...user };
    });
  },

  async updatePreferences(patch: Partial<UserPreferences>): Promise<UserPreferences> {
    if (!config.isDemo) {
      const user = await apiClient.patch<User>(endpoints.users.preferences, patch);
      return user.preferences;
    }
    await latency();
    return writeDb((db) => {
      const user = db.users.find((entry) => entry.id === currentUserId());
      if (!user) throw new Error('Your profile could not be found.');
      user.preferences = { ...user.preferences, ...patch };
      return { ...user.preferences };
    });
  },

  async updateNotificationPreferences(
    patch: Partial<NotificationPreferences>,
  ): Promise<NotificationPreferences> {
    if (!config.isDemo) {
      return apiClient.patch<NotificationPreferences>(endpoints.users.notifications, patch);
    }
    await latency();
    return writeDb((db) => {
      const user = db.users.find((entry) => entry.id === currentUserId());
      if (!user) throw new Error('Your profile could not be found.');
      user.preferences.notifications = { ...user.preferences.notifications, ...patch };
      return { ...user.preferences.notifications };
    });
  },

  async changePassword(): Promise<{ ok: true }> {
    if (!config.isDemo) return apiClient.post(endpoints.auth.changePassword, {});
    await latency();
    // Demo mode has no credential store — nothing is persisted or verified.
    return { ok: true };
  },
};
