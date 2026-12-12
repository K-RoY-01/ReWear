import { Router } from 'express';
import * as controller from '../controllers/marketplace.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import {
  createListingSchema,
  listingQuerySchema,
  listingStatusSchema,
  purchaseSchema,
  updateListingSchema,
} from '../validators/marketplace.validators';
import { idParam } from '../validators/wardrobe.validators';

const router = Router();

/*
 * Middleware is applied per route rather than with a blanket `router.use`,
 * because browsing stays public while mutations do not:
 *  - GET /listings and GET /listings/:id are public (the landing page preview
 *    and shared links must work for visitors);
 *  - inactive listings are still hidden from non-owners, which the controller
 *    decides using the optional session from `attachUser`.
 */
router.get('/listings', validateQuery(listingQuerySchema), asyncHandler(controller.list));
router.get('/locations', asyncHandler(controller.locations));

router.get(
  '/listings/mine',
  requireAuth,
  asyncHandler(controller.listMine),
);
router.post(
  '/listings',
  requireAuth,
  validateBody(createListingSchema),
  asyncHandler(controller.createListing),
);
router.get('/listings/:id', validateParams(idParam), asyncHandler(controller.detail));
router.patch(
  '/listings/:id',
  requireAuth,
  validateParams(idParam),
  validateBody(updateListingSchema),
  asyncHandler(controller.updateListing),
);
router.patch(
  '/listings/:id/status',
  requireAuth,
  validateParams(idParam),
  validateBody(listingStatusSchema),
  asyncHandler(controller.setStatus),
);
router.post(
  '/listings/:id/purchase',
  requireAuth,
  validateParams(idParam),
  validateBody(purchaseSchema),
  asyncHandler(controller.purchase),
);
router.delete(
  '/listings/:id',
  requireAuth,
  validateParams(idParam),
  asyncHandler(controller.removeListing),
);

export default router;
