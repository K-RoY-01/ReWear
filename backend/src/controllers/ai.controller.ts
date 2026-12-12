import type { Request, Response } from 'express';
import * as analysisService from '../services/analysis.service';
import * as outfitService from '../services/outfit.service';
import { ok } from '../utils/http';
import { unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function analyzeClothing(req: Request, res: Response) {
  const result = await analysisService.analyze({
    userId: userId(req),
    imageUrl: String(req.body.imageUrl),
    imageName: req.body.imageName,
    description: req.body.description,
    categoryHint: req.body.categoryHint,
  });
  return ok(res, result);
}

export async function confirmAnalysis(req: Request, res: Response) {
  const result = await analysisService.confirmAnalysis({
    userId: userId(req),
    itemId: String(req.body.itemId),
    analysis: req.body.analysis,
  });
  return ok(res, result, 'Analysis saved.');
}

export async function recommendOutfits(req: Request, res: Response) {
  const result = await outfitService.recommend({
    userId: userId(req),
    preferences: req.body.preferences,
  });
  return ok(res, result);
}
