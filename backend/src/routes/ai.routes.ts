import { Router } from 'express';
import * as controller from '../controllers/ai.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { aiLimiter } from '../middleware/rate-limit';
import { analyzeSchema, confirmAnalysisSchema } from '../validators/wardrobe.validators';
import { recommendSchema } from '../validators/outfit.validators';

const router = Router();
router.use(requireAuth);
router.use(aiLimiter);

/** Vision analysis of a single uploaded garment photo. */
router.post('/analyze-clothing', validateBody(analyzeSchema), asyncHandler(controller.analyzeClothing));
/** Persists the user-reviewed analysis together with its wardrobe item. */
router.post('/analyze-clothing/confirm', validateBody(confirmAnalysisSchema), asyncHandler(controller.confirmAnalysis));
/** Outfit combinations built only from the caller's wardrobe. */
router.post('/recommend-outfits', validateBody(recommendSchema), asyncHandler(controller.recommendOutfits));

export default router;
