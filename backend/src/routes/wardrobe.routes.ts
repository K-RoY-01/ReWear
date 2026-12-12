import { Router } from 'express';
import * as controller from '../controllers/wardrobe.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateParams } from '../middleware/validate';
import {
  confirmAnalysisSchema,
  createClothingSchema,
  idParam,
  updateClothingSchema,
  wearSchema,
} from '../validators/wardrobe.validators';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.list));
router.get('/counts', asyncHandler(controller.counts));
router.post('/', validateBody(createClothingSchema), asyncHandler(controller.createItem));
router.get('/:id', validateParams(idParam), asyncHandler(controller.detail));
router.patch('/:id', validateParams(idParam), validateBody(updateClothingSchema), asyncHandler(controller.updateItem));
router.delete('/:id', validateParams(idParam), asyncHandler(controller.removeItem));
router.post('/:id/wear', validateParams(idParam), validateBody(wearSchema), asyncHandler(controller.recordWear));
router.post('/:id/repair', validateParams(idParam), asyncHandler(controller.completeRepair));
router.post('/:id/donate', validateParams(idParam), asyncHandler(controller.completeDonation));
router.get('/:id/analysis', validateParams(idParam), asyncHandler(controller.analysisHistory));

export { confirmAnalysisSchema };
export default router;
