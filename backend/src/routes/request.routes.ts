import { Router } from 'express';
import * as controller from '../controllers/request.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateParams } from '../middleware/validate';
import { createRequestSchema, respondRequestSchema } from '../validators/marketplace.validators';
import { idParam } from '../validators/wardrobe.validators';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.listMine));
router.get('/sent', asyncHandler(controller.listMine));
router.get('/received', asyncHandler(controller.listMine));
router.post('/', validateBody(createRequestSchema), asyncHandler(controller.createRequest));
router.get('/:id', validateParams(idParam), asyncHandler(controller.detail));
router.patch('/:id/status', validateParams(idParam), validateBody(respondRequestSchema), asyncHandler(controller.respond));
router.patch('/:id', validateParams(idParam), validateBody(respondRequestSchema), asyncHandler(controller.respond));
router.post('/:id/cancel', validateParams(idParam), asyncHandler(controller.cancel));

export default router;
