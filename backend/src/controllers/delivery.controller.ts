import type { Request, Response } from 'express';
import * as deliveryService from '../services/delivery.service';
import { ok, created } from '../utils/http';
import { unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function list(req: Request, res: Response) {
  return ok(res, await deliveryService.listMine(userId(req)));
}

export async function summary(req: Request, res: Response) {
  return ok(res, await deliveryService.summary(userId(req)));
}

/** Books the delivery for a sale the buyer was already accepted on. */
export async function create(req: Request, res: Response) {
  return created(
    res,
    await deliveryService.create(userId(req), req.body.transactionId as string, req.body),
    'Delivery booked. Cash is collected on arrival.',
  );
}
