import type { Request, Response } from 'express';
import * as requestService from '../services/request.service';
import { ok, created } from '../utils/http';
import { unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function listMine(req: Request, res: Response) {
  return ok(res, await requestService.listMine(userId(req)));
}

export async function listForListing(req: Request, res: Response) {
  const listingId = (req.query.listingId as string) || (req.params.id as string);
  return ok(res, await requestService.listForListing(userId(req), String(listingId)));
}

export async function detail(req: Request, res: Response) {
  return ok(res, await requestService.getById(userId(req), req.params.id as string));
}

export async function createRequest(req: Request, res: Response) {
  return created(
    res,
    await requestService.create({
      userId: userId(req),
      listingId: req.body.listingId,
      message: req.body.message,
      offeredItemId: req.body.offeredItemId,
    }),
    'Request sent.',
  );
}

export async function respond(req: Request, res: Response) {
  return ok(
    res,
    await requestService.respond(userId(req), req.params.id as string, req.body.status),
    'Request updated.',
  );
}

export async function cancel(req: Request, res: Response) {
  return ok(res, await requestService.cancel(userId(req), req.params.id as string), 'Request cancelled.');
}
