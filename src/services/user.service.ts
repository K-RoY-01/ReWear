import { config } from '@/constants/config';
import { apiClient } from '@/lib/api-client';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type { NotificationPreferences, User, UserPreferences } from '@/types';

export const userService = {
  async getProfile(): Promise<User | null> {
    if (!config.isDemo) return apiClient.get<User>('/api/users/me');
    await latency();
    return writeDb((db) => db.users.find((user) => user.id === currentUserId()) ?? null);
  },

  async updateProfile(patch: Partial<Pick<User, 'name' | 'email' | 'location' | 'bio' | 'avatarUrl'>>): Promise<User> {
    if (!config.isDemo) return apiClient.patch<User>('/api/users/me', patch);
    await latency();
    return writeDb((db) => {
      const user = db.users.find((entry) => entry.id === currentUserId());
      if (!user) throw new Error('Your profile could not be found.');
      Object.assign(user, patch);
      return { ...user };
    });
  },

  async updatePreferences(patch: Partial<UserPreferences>): Promise<UserPreferences> {
    if (!config.isDemo) return apiClient.patch<UserPreferences>('/api/users/me/preferences', patch);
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
      return apiClient.patch<NotificationPreferences>('/api/users/me/notifications', patch);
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
    if (!config.isDemo) return apiClient.post('/api/auth/change-password', {});
    await latency();
    // Demo mode has no credential store — nothing is persisted or verified.
    return { ok: true };
  },
};
