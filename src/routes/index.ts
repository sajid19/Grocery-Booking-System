import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes';
import itemRoutes from '../modules/items/item.routes';
import orderRoutes from '../modules/orders/order.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/items', itemRoutes);
router.use('/orders', orderRoutes);

export default router;
