import { Router } from 'express';
import * as controller from '../controllers/notification.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateParams } from '../middleware/validate';
import { idParam } from '../validators/wardrobe.validators';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.list));
router.get('/unread-count', asyncHandler(controller.unreadCount));
router.patch('/read-all', asyncHandler(controller.markAllRead));
router.patch('/:id/read', validateParams(idParam), asyncHandler(controller.markRead));
router.patch('/:id', validateParams(idParam), asyncHandler(controller.markRead));
router.delete('/:id', validateParams(idParam), asyncHandler(controller.remove));

export default router;
