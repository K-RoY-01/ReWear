import type { Request, Response } from 'express';
import * as sustainabilityService from '../services/sustainability.service';
import { ok, created } from '../utils/http';
import { unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function summary(req: Request, res: Response) {
  return ok(res, await sustainabilityService.summary(userId(req)));
}

export async function activities(req: Request, res: Response) {
  return ok(res, await sustainabilityService.listActivities(userId(req)));
}

export async function monthly(req: Request, res: Response) {
  return ok(res, await sustainabilityService.monthly(userId(req)));
}

export async function breakdown(req: Request, res: Response) {
  return ok(res, await sustainabilityService.activityBreakdown(userId(req)));
}

export async function score(req: Request, res: Response) {
  return ok(res, await sustainabilityService.score(userId(req)));
}

export async function logActivity(req: Request, res: Response) {
  return created(res, await sustainabilityService.logManualActivity(userId(req), req.body), 'Activity logged.');
}

export async function snapshot(req: Request, res: Response) {
  return created(res, await sustainabilityService.snapshotScore(userId(req)));
}
