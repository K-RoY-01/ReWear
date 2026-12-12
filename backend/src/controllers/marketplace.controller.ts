import type { Request, Response } from 'express';
import * as marketplaceService from '../services/marketplace.service';
import { csv, ok, created } from '../utils/http';
import { unauthorized } from '../utils/errors';
import type { ClothingCategory, Condition, ListingStatus, ListingType, MarketplaceSort } from '../types/api';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function list(req: Request, res: Response) {
  const page = Number(req.query.page) || 1;
  const pageSize = Number(req.query.pageSize) || 12;

  const result = await marketplaceService.list({
    search: (req.query.search as string) || undefined,
    categories: csv(req.query.category) as ClothingCategory[],
    conditions: csv(req.query.condition) as Condition[],
    listingTypes: csv(req.query.type) as ListingType[],
    status: (req.query.status as ListingStatus) || undefined,
    location: (req.query.location as string) || undefined,
    minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    sort: (req.query.sort as MarketplaceSort) || undefined,
    page,
    pageSize,
  });

  // Paginated listing response: items + pagination metadata.
  return ok(res, { items: result.items, pagination: result.pagination });
}

export async function listMine(req: Request, res: Response) {
  return ok(res, await marketplaceService.listMine(userId(req)));
}

export async function detail(req: Request, res: Response) {
  const listing = await marketplaceService.getById(req.params.id as string, req.user?.id);
  void marketplaceService.registerView(req.params.id as string, req.user?.id);
  return ok(res, listing);
}

export async function createListing(req: Request, res: Response) {
  return created(
    res,
    await marketplaceService.create(userId(req), req.body),
    'Your listing is live.',
  );
}

export async function updateListing(req: Request, res: Response) {
  return ok(
    res,
    await marketplaceService.update(userId(req), req.params.id as string, req.body),
    'Listing updated.',
  );
}

export async function setStatus(req: Request, res: Response) {
  return ok(
    res,
    await marketplaceService.setStatus(userId(req), req.params.id as string, req.body.status),
    'Listing status updated.',
  );
}

export async function removeListing(req: Request, res: Response) {
  await marketplaceService.remove(userId(req), req.params.id as string);
  return ok(res, { ok: true }, 'Listing removed.');
}

export async function purchase(req: Request, res: Response) {
  const result = await marketplaceService.purchase(userId(req), req.params.id as string, req.body);
  return created(res, result, 'Order placed. Cash is collected when it arrives.');
}

export async function locations(_req: Request, res: Response) {
  return ok(res, await marketplaceService.locations());
}
