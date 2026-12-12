import { Router } from 'express';
import multer from 'multer';
import type { Request } from 'express';
import * as controller from '../controllers/upload.controller';
import { asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { uploadLimiter } from '../middleware/rate-limit';
import { config } from '../config/env';

/**
 * Images are held in memory only long enough to be validated and streamed to
 * Cloudinary (or written to disk). Nothing is stored before validation passes.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploads.maxBytes, files: 1 },
  fileFilter: (_req: Request, file, callback) => {
    if (!(config.uploads.allowedMimeTypes as readonly string[]).includes(file.mimetype)) {
      return callback(new Error('Unsupported image type'));
    }
    return callback(null, true);
  },
});

const router = Router();
router.use(requireAuth);
router.use(uploadLimiter);

router.post('/image', upload.single('image'), asyncHandler(controller.upload));
router.delete('/image', asyncHandler(controller.removeUploaded));

export default router;
