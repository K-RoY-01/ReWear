import type { Request, Response } from 'express';
import * as outfitService from '../services/outfit.service';
import { ok, created } from '../utils/http';
import { unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function listSaved(req: Request, res: Response) {
  return ok(res, await outfitService.listSaved(userId(req)));
}

export async function getSaved(req: Request, res: Response) {
  return ok(res, await outfitService.getSaved(userId(req), req.params.id as string));
}

export async function saveOutfit(req: Request, res: Response) {
  const body = req.body;
  const result = await outfitService.save({
    userId: userId(req),
    name: body.name,
    itemIds: body.itemIds,
    occasion: body.occasion,
    style: body.style,
    description: body.description,
    stylingTips: body.stylingTips,
    reason: body.reason ?? body.sustainabilityReason ?? '',
    weather: body.preferences?.weather,
    colorPreference: body.preferences?.colorPreference,
  });
  return created(res, result, 'Outfit saved.');
}

export async function removeSaved(req: Request, res: Response) {
  await outfitService.remove(userId(req), req.params.id as string);
  return ok(res, { ok: true }, 'Outfit removed.');
}

export async function recommendations(req: Request, res: Response) {
  return ok(res, await outfitService.history(userId(req)));
}
