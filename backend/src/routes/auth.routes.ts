import { Router } from 'express';
import * as controller from '../controllers/auth.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { authLimiter } from '../middleware/rate-limit';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.validators';

const router = Router();

// Google sign-in. The callback is a top-level browser navigation that Google
// redirects to, so it is not rate limited the same way the JSON endpoints are;
// /start is, because it is the one an attacker can point at in bulk.
router.get('/providers', asyncHandler(controller.providers));
router.get('/google/start', authLimiter, asyncHandler(controller.googleStart));
router.get('/google/callback', asyncHandler(controller.googleCallback));

router.post('/register', authLimiter, validateBody(registerSchema), asyncHandler(controller.register));
router.post('/login', authLimiter, validateBody(loginSchema), asyncHandler(controller.login));
router.post('/logout', asyncHandler(controller.logout));
router.get('/me', requireAuth, asyncHandler(controller.me));
router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), asyncHandler(controller.forgotPassword));
router.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), asyncHandler(controller.resetPassword));
router.post('/change-password', requireAuth, validateBody(changePasswordSchema), asyncHandler(controller.changePassword));

export default router;
