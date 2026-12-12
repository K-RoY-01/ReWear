import type { Request, Response } from 'express';
import * as wardrobeService from '../services/wardrobe.service';
import * as analysisService from '../services/analysis.service';
import { csv, ok, created } from '../utils/http';
import { unauthorized } from '../utils/errors';
import type { ClothingCategory, ColorFamily, Condition, LifeCycleStatus, WardrobeSort } from '../types/api';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function list(req: Request, res: Response) {
  const items = await wardrobeService.list(userId(req), {
    search: (req.query.search as string) || undefined,
    categories: csv(req.query.category) as ClothingCategory[],
    colorFamilies: csv(req.query.color) as ColorFamily[],
    conditions: csv(req.query.condition) as Condition[],
    lifeCycleStatuses: csv(req.query.status) as LifeCycleStatus[],
    sort: (req.query.sort as WardrobeSort) || undefined,
  });
  return ok(res, items);
}

export async function detail(req: Request, res: Response) {
  return ok(res, await wardrobeService.get(userId(req), req.params.id as string));
}

export async function createItem(req: Request, res: Response) {
  return created(res, await wardrobeService.create(userId(req), req.body), 'Added to your wardrobe.');
}

export async function updateItem(req: Request, res: Response) {
  return ok(res, await wardrobeService.update(userId(req), req.params.id as string, req.body), 'Item updated.');
}

export async function removeItem(req: Request, res: Response) {
  await wardrobeService.remove(userId(req), req.params.id as string);
  return ok(res, { ok: true }, 'Item removed from your wardrobe.');
}

export async function recordWear(req: Request, res: Response) {
  return ok(res, await wardrobeService.recordWear(userId(req), req.params.id as string, req.body?.notes));
}

export async function completeRepair(req: Request, res: Response) {
  return ok(
    res,
    await wardrobeService.completeRepair(userId(req), req.params.id as string),
    'Repair completed — a circular action was recorded.',
  );
}

export async function completeDonation(req: Request, res: Response) {
  return ok(
    res,
    await wardrobeService.completeDonation(userId(req), req.params.id as string),
    'Donation confirmed — a circular action was recorded.',
  );
}

export async function analysisHistory(req: Request, res: Response) {
  return ok(res, await analysisService.historyForItem(userId(req), req.params.id as string));
}

export async function counts(req: Request, res: Response) {
  return ok(res, await wardrobeService.counts(userId(req)));
}
