import type { Request, Response } from 'express';
import * as userService from '../services/user.service';
import { ok } from '../utils/http';
import { unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function me(req: Request, res: Response) {
  return ok(res, await userService.getProfile(userId(req)));
}

export async function updateMe(req: Request, res: Response) {
  return ok(res, await userService.updateProfile(userId(req), req.body), 'Profile updated.');
}

export async function updatePreferences(req: Request, res: Response) {
  return ok(res, await userService.updatePreferences(userId(req), req.body), 'Preferences updated.');
}

export async function updateNotifications(req: Request, res: Response) {
  const preferences = await userService.updatePreferences(userId(req), {
    notifications: req.body,
  });
  return ok(res, preferences.notifications, 'Notification settings updated.');
}

export async function publicProfile(req: Request, res: Response) {
  return ok(res, { id: req.params.id });
}
