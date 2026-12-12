import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import wardrobeRoutes from './wardrobe.routes';
import aiRoutes from './ai.routes';
import outfitRoutes from './outfit.routes';
import marketplaceRoutes from './marketplace.routes';
import requestRoutes from './request.routes';
import transactionRoutes from './transaction.routes';
import deliveryRoutes from './delivery.routes';
import sustainabilityRoutes from './sustainability.routes';
import notificationRoutes from './notification.routes';
import uploadRoutes from './upload.routes';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    success: true,
    data: {
      name: 'ReWear API',
      version: '1.0.0',
      docs: '/api/docs',
      endpoints: [
        '/api/auth',
        '/api/users',
        '/api/wardrobe',
        '/api/ai',
        '/api/outfits',
        '/api/marketplace',
        '/api/requests',
        '/api/transactions',
        '/api/deliveries',
        '/api/sustainability',
        '/api/notifications',
        '/api/uploads',
      ],
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/wardrobe', wardrobeRoutes);
router.use('/ai', aiRoutes);
router.use('/outfits', outfitRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use('/requests', requestRoutes);
router.use('/transactions', transactionRoutes);
router.use('/deliveries', deliveryRoutes);
router.use('/sustainability', sustainabilityRoutes);
router.use('/notifications', notificationRoutes);
router.use('/uploads', uploadRoutes);

export default router;
