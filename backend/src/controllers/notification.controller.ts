import type { Request, Response } from 'express';
import * as notificationService from '../services/notification.service';
import { serializeNotification } from '../utils/serializers';
import { ok } from '../utils/http';
import { notFound, unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function list(req: Request, res: Response) {
  const rows = await notificationService.findAll(userId(req));
  return ok(res, rows.map(serializeNotification));
}

export async function unreadCount(req: Request, res: Response) {
  return ok(res, { count: await notificationService.unreadCount(userId(req)) });
}

export async function markRead(req: Request, res: Response) {
  const done = await notificationService.markRead(userId(req), req.params.id as string);
  if (!done) throw notFound('That notification no longer exists.');
  return ok(res, { ok: true });
}

export async function markAllRead(req: Request, res: Response) {
  const count = await notificationService.markAllRead(userId(req));
  return ok(res, { updated: count });
}

export async function remove(req: Request, res: Response) {
  const done = await notificationService.remove(userId(req), req.params.id as string);
  if (!done) throw notFound('That notification no longer exists.');
  return ok(res, { ok: true });
}
