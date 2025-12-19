import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { productSearchSchema, orderSearchSchema } from './search.validation.js';
import * as searchController from './search.controller.js';

const router = Router();

/**
 * @route GET /api/search/products
 * @desc Search products with full-text search
 * @access Public
 */
router.get(
  '/products',
  validate(productSearchSchema, 'query'),
  searchController.searchProductsController
);

/**
 * @route GET /api/search/orders
 * @desc Search orders with full-text search
 * @access Private (users see own orders, admin sees all)
 */
router.get(
  '/orders',
  authenticate,
  validate(orderSearchSchema, 'query'),
  searchController.searchOrdersController
);

export { router as searchRoutes };
