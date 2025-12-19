import type { Request, Response, NextFunction, RequestHandler } from 'express';
import * as productService from './product.service.js';
import { successResponse, paginatedResponse } from '../../shared/response/index.js';
import { HTTP_STATUS } from '../../shared/constants/index.js';
import { logger } from '../../shared/logger/index.js';
import type {
  CreateProductDto,
  UpdateProductDto,
  UpdateStockDto,
  ProductListQueryDto,
} from './product.validation.js';

export const createProduct: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as CreateProductDto;
    logger.info({ msg: 'Create product request', sku: body.sku, name: body.name });

    const product = await productService.createProduct(body);

    logger.info({ msg: 'Product created successfully', productId: product.id, sku: product.sku });
    res.status(HTTP_STATUS.CREATED).json(successResponse(product));
  } catch (error) {
    logger.warn({ msg: 'Create product failed', sku: (req.body as CreateProductDto).sku, error });
    next(error);
  }
};

export const getProduct: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const productId = req.params.id as string;
    const product = await productService.getProductById(productId);
    res.status(HTTP_STATUS.OK).json(successResponse(product));
  } catch (error) {
    logger.warn({ msg: 'Get product failed', productId: req.params.id, error });
    next(error);
  }
};

export const updateProduct: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const productId = req.params.id as string;
    const body = req.body as UpdateProductDto;
    logger.info({ msg: 'Update product request', productId, updates: Object.keys(body) });

    const product = await productService.updateProduct(productId, body);

    logger.info({ msg: 'Product updated successfully', productId: product.id });
    res.status(HTTP_STATUS.OK).json(successResponse(product));
  } catch (error) {
    logger.warn({ msg: 'Update product failed', productId: req.params.id, error });
    next(error);
  }
};

export const deleteProduct: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const productId = req.params.id as string;
    logger.info({ msg: 'Delete product request', productId });

    await productService.deleteProduct(productId);

    logger.info({ msg: 'Product deleted successfully', productId });
    res.status(HTTP_STATUS.NO_CONTENT).send();
  } catch (error) {
    logger.warn({ msg: 'Delete product failed', productId: req.params.id, error });
    next(error);
  }
};

export const updateStock: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const productId = req.params.id as string;
    const body = req.body as UpdateStockDto;
    logger.info({ msg: 'Update stock request', productId, operation: body.operation, quantity: body.quantity });

    const product = await productService.updateStock(productId, body);

    logger.info({ msg: 'Stock updated successfully', productId, newStock: product.stock });
    res.status(HTTP_STATUS.OK).json(successResponse(product));
  } catch (error) {
    logger.warn({ msg: 'Update stock failed', productId: req.params.id, error });
    next(error);
  }
};

export const listProducts: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = req.query as unknown as ProductListQueryDto;
    const { products, total } = await productService.listProducts(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    res.status(HTTP_STATUS.OK).json(paginatedResponse(products, page, limit, total));
  } catch (error) {
    logger.warn({ msg: 'List products failed', error });
    next(error);
  }
};
