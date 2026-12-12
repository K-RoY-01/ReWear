import { Router } from 'express';
import * as controller from '../controllers/transaction.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateParams } from '../middleware/validate';
import { transactionStatusSchema } from '../validators/marketplace.validators';
import { idParam } from '../validators/wardrobe.validators';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.list));
router.get('/:id', validateParams(idParam), asyncHandler(controller.detail));
router.patch('/:id/status', validateParams(idParam), validateBody(transactionStatusSchema), asyncHandler(controller.setStatus));

export default router;
