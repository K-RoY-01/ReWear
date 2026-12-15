import type { Request, Response } from 'express';
import * as transactionService from '../services/transaction.service';
import { ok } from '../utils/http';
import { badRequest, unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function list(req: Request, res: Response) {
  return ok(res, await transactionService.list(userId(req)));
}

export async function detail(req: Request, res: Response) {
  return ok(res, await transactionService.getById(userId(req), req.params.id as string));
}

export async function setStatus(req: Request, res: Response) {
  const status = req.body.status as 'Dispatched' | 'Completed' | 'Cancelled';
  if (status === 'Dispatched') {
    return ok(res, await transactionService.dispatch(userId(req), req.params.id as string), 'Order marked as dispatched.');
  }
  if (status === 'Completed') {
    return ok(res, await transactionService.complete(userId(req), req.params.id as string), 'Transaction completed.');
  }
  if (status === 'Cancelled') {
    return ok(res, await transactionService.cancel(userId(req), req.params.id as string), 'Transaction cancelled.');
  }
  throw badRequest('Unsupported transaction status.');
}
