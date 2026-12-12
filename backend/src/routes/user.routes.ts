import { Router } from 'express';
import * as controller from '../controllers/user.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  notificationPrefsSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from '../validators/user.validators';

const router = Router();
router.use(requireAuth);

router.get('/me', asyncHandler(controller.me));
router.patch('/me', validateBody(updateProfileSchema), asyncHandler(controller.updateMe));
router.patch('/me/preferences', validateBody(updatePreferencesSchema), asyncHandler(controller.updatePreferences));
router.patch('/me/notifications', validateBody(notificationPrefsSchema), asyncHandler(controller.updateNotifications));

export default router;
