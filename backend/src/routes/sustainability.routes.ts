import { Router } from 'express';
import * as controller from '../controllers/sustainability.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { logActivitySchema } from '../validators/user.validators';

const router = Router();
router.use(requireAuth);

router.get('/summary', asyncHandler(controller.summary));
router.get('/activities', asyncHandler(controller.activities));
router.post('/activities', validateBody(logActivitySchema), asyncHandler(controller.logActivity));
router.get('/monthly', asyncHandler(controller.monthly));
router.get('/activity-breakdown', asyncHandler(controller.breakdown));
router.get('/score', asyncHandler(controller.score));
router.post('/score/snapshot', asyncHandler(controller.snapshot));

export default router;
