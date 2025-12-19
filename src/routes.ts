import { Router } from 'express';
import { authRoutes } from './modules/auth/index.js';
import { userRoutes } from './modules/users/index.js';
import { productRoutes } from './modules/products/index.js';
import { orderRoutes } from './modules/orders/index.js';
import { searchRoutes } from './modules/search/index.js';

const router = Router();

// Module routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/products', productRoutes);
router.use('/orders', orderRoutes);
router.use('/search', searchRoutes);

// API info
router.get('/', (_req, res) => {
  res.json({
    message: 'Event-Driven Commerce API',
    version: '1.0.0',
    docs: '/api/docs',
  });
});

export { router as routes };
