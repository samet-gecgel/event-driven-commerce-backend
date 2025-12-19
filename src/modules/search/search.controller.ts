import type { Request, Response, NextFunction } from 'express';
import * as searchService from './search.service.js';
import { successResponse } from '../../shared/response/index.js';
import { logger } from '../../shared/logger/index.js';
import type { AuthenticatedRequest } from '../../middlewares/auth.middleware.js';
import type { ProductSearchInput, OrderSearchInput } from './search.validation.js';

export async function searchProductsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ProductSearchInput;
    logger.debug({ msg: 'Product search request', query: query.query, filters: { minPrice: query.minPrice, maxPrice: query.maxPrice, inStock: query.inStock } });

    const result = await searchService.searchProducts(query);

    logger.debug({ msg: 'Product search completed', resultCount: result.results.length, total: result.total });
    res.status(200).json(
      successResponse(result, {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      })
    );
  } catch (error) {
    logger.warn({ msg: 'Product search failed', error });
    next(error);
  }
}

export async function searchOrdersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authReq = req as AuthenticatedRequest;
    const query = req.query as unknown as OrderSearchInput;
    const isAdmin = authReq.user.role === 'ADMIN';
    logger.debug({ msg: 'Order search request', userId: authReq.user.userId, isAdmin, query: query.query });

    const result = await searchService.searchOrders(query, authReq.user.userId, isAdmin);

    logger.debug({ msg: 'Order search completed', resultCount: result.results.length, total: result.total });
    res.status(200).json(
      successResponse(result, {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      })
    );
  } catch (error) {
    logger.warn({ msg: 'Order search failed', error });
    next(error);
  }
}
