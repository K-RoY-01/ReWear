import { Router } from 'express';
import * as controller from '../controllers/outfit.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateParams } from '../middleware/validate';
import { saveOutfitSchema } from '../validators/outfit.validators';
import { idParam } from '../validators/wardrobe.validators';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.listSaved));
router.post('/', validateBody(saveOutfitSchema), asyncHandler(controller.saveOutfit));
router.get('/recommendations', asyncHandler(controller.recommendations));
router.get('/saved', asyncHandler(controller.listSaved));
router.get('/:id', validateParams(idParam), asyncHandler(controller.getSaved));
router.delete('/:id', validateParams(idParam), asyncHandler(controller.removeSaved));

export default router;
