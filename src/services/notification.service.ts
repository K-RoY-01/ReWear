import { config } from '@/constants/config';
import { apiClient } from '@/lib/api-client';
import { endpoints } from '@/services/http/endpoints';
import { latency, writeDb } from '@/services/demo/db';
import { currentUserId } from '@/services/session';
import type { AppNotification } from '@/types';

export const notificationService = {
  async list(): Promise<AppNotification[]> {
    if (!config.isDemo) return apiClient.get<AppNotification[]>(endpoints.notifications.list);
    await latency();
    return writeDb((db) =>
      db.notifications
        .filter((notification) => notification.ownerId === currentUserId())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  },

  async markRead(id: string): Promise<void> {
    if (!config.isDemo) {
      await apiClient.patch(endpoints.notifications.read(id), { read: true });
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
      await apiClient.patch(endpoints.notifications.readAll);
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
      await apiClient.delete(endpoints.notifications.remove(id));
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
