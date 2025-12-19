import type { Request, Response, NextFunction, RequestHandler } from 'express';
import * as orderService from './order.service.js';
import { successResponse, paginatedResponse } from '../../shared/response/index.js';
import { HTTP_STATUS } from '../../shared/constants/index.js';
import { logger } from '../../shared/logger/index.js';
import type { AuthenticatedRequest } from '../../middlewares/auth.middleware.js';
import type {
  CreateOrderDto,
  UpdateOrderStatusDto,
  OrderListQueryDto,
} from './order.validation.js';

export const createOrder: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const body = req.body as CreateOrderDto;
    logger.info({ msg: 'Create order request', userId: authReq.user.userId, itemCount: body.items.length });

    const order = await orderService.createOrder(authReq.user.userId, body);

    logger.info({ msg: 'Order created successfully', orderId: order.id, orderNumber: order.orderNumber });
    res.status(HTTP_STATUS.CREATED).json(successResponse(order));
  } catch (error) {
    const authReq = req as AuthenticatedRequest;
    logger.warn({ msg: 'Create order failed', userId: authReq.user?.userId, error });
    next(error);
  }
};

export const getOrder: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const orderId = req.params.id as string;
    const isAdmin = authReq.user.role === 'ADMIN';

    const order = await orderService.getOrderById(orderId, authReq.user.userId, isAdmin);

    res.status(HTTP_STATUS.OK).json(successResponse(order));
  } catch (error) {
    logger.warn({ msg: 'Get order failed', orderId: req.params.id, error });
    next(error);
  }
};

export const updateOrderStatus: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const orderId = req.params.id as string;
    const body = req.body as UpdateOrderStatusDto;
    logger.info({ msg: 'Update order status request', orderId, newStatus: body.status });

    const order = await orderService.updateOrderStatus(orderId, body.status);

    logger.info({ msg: 'Order status updated successfully', orderId, status: order.status });
    res.status(HTTP_STATUS.OK).json(successResponse(order));
  } catch (error) {
    logger.warn({ msg: 'Update order status failed', orderId: req.params.id, error });
    next(error);
  }
};

export const cancelOrder: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const orderId = req.params.id as string;
    const isAdmin = authReq.user.role === 'ADMIN';
    logger.info({ msg: 'Cancel order request', orderId, userId: authReq.user.userId });

    const order = await orderService.cancelOrder(orderId, authReq.user.userId, isAdmin);

    logger.info({ msg: 'Order cancelled successfully', orderId, orderNumber: order.orderNumber });
    res.status(HTTP_STATUS.OK).json(successResponse(order));
  } catch (error) {
    logger.warn({ msg: 'Cancel order failed', orderId: req.params.id, error });
    next(error);
  }
};

export const listOrders: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const query = req.query as unknown as OrderListQueryDto;
    const isAdmin = authReq.user.role === 'ADMIN';

    const { orders, total } = await orderService.listOrders(query, authReq.user.userId, isAdmin);

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    res.status(HTTP_STATUS.OK).json(paginatedResponse(orders, page, limit, total));
  } catch (error) {
    logger.warn({ msg: 'List orders failed', error });
    next(error);
  }
};

export const getMyOrders: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const query = req.query as unknown as OrderListQueryDto;

    const { orders, total } = await orderService.listOrders(query, authReq.user.userId, false);

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    res.status(HTTP_STATUS.OK).json(paginatedResponse(orders, page, limit, total));
  } catch (error) {
    logger.warn({ msg: 'Get my orders failed', error });
    next(error);
  }
};
