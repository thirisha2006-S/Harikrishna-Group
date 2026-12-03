import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { addressRouter } from './address.routes.js';
import { catalogRouter } from './catalog.routes.js';
import { cartRouter } from './cart.routes.js';
import { wishlistRouter } from './wishlist.routes.js';
import { orderRouter } from './order.routes.js';
import { paymentRouter } from './payment.routes.js';
import { prescriptionRouter } from './prescription.routes.js';
import { reviewRouter } from './review.routes.js';
import { notificationRouter } from './notification.routes.js';
import { adminRouter } from './admin.routes.js';
import { sellerRouter } from './seller.routes.js';
import { growthRouter, publicGrowthRouter } from './growth.routes.js';
import { doctorRouter } from './doctor.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ success: true, message: 'API healthy', timestamp: new Date().toISOString() });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/addresses', addressRouter);
apiRouter.use('/catalog', catalogRouter);
apiRouter.use('/cart', cartRouter);
apiRouter.use('/wishlist', wishlistRouter);
apiRouter.use('/orders', orderRouter);
apiRouter.use('/payments', paymentRouter);
apiRouter.use('/prescriptions', prescriptionRouter);
apiRouter.use('/reviews', reviewRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/seller', sellerRouter);
apiRouter.use('/growth', publicGrowthRouter);
apiRouter.use('/growth', growthRouter);
apiRouter.use('/doctor', doctorRouter);