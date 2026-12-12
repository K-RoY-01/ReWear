import { config } from '@/constants/config';
import { apiClient } from '@/lib/api-client';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type { AppNotification } from '@/types';

export const notificationService = {
  async list(): Promise<AppNotification[]> {
    if (!config.isDemo) return apiClient.get<AppNotification[]>('/api/notifications');
    await latency();
    return writeDb((db) =>
      db.notifications
        .filter((notification) => notification.ownerId === currentUserId())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  },

  async markRead(id: string): Promise<void> {
    if (!config.isDemo) {
      await apiClient.patch(`/api/notifications/${id}`, { read: true });
      return;
    }
    writeDb((db) => {
      const notification = db.notifications.find(
        (entry) => entry.id === id && entry.ownerId === currentUserId(),
      );
      if (notification) notification.read = true;
      return true;
    });
  },

  async markAllRead(): Promise<void> {
    if (!config.isDemo) {
      await apiClient.patch('/api/notifications/read-all');
      return;
    }
    writeDb((db) => {
      db.notifications
        .filter((notification) => notification.ownerId === currentUserId())
        .forEach((notification) => {
          notification.read = true;
        });
      return true;
    });
  },

  async remove(id: string): Promise<void> {
    if (!config.isDemo) {
      await apiClient.delete(`/api/notifications/${id}`);
      return;
    }
    writeDb((db) => {
      db.notifications = db.notifications.filter(
        (notification) => !(notification.id === id && notification.ownerId === currentUserId()),
      );
      return true;
    });
  },
};
