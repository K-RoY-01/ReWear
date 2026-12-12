import { Router } from 'express';
import * as controller from '../controllers/delivery.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { deliveryRequestSchema } from '../validators/marketplace.validators';

const router = Router();
router.use(requireAuth);

router.get('/summary', asyncHandler(controller.summary));
router.get('/', asyncHandler(controller.list));
router.post('/', validateBody(deliveryRequestSchema), asyncHandler(controller.create));

export default router;
