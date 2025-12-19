import { prisma } from '../../config/index.js';
import { logger } from '../../shared/logger/index.js';
import {
  NotFoundError,
  BadRequestError,
  InternalError,
  ForbiddenError,
} from '../../shared/errors/index.js';
import {
  publishOrderCreated,
  publishOrderUpdated,
  publishOrderCancelled,
  publishNotification,
} from '../../shared/events/index.js';
import {
  emitOrderCreated,
  emitOrderUpdated,
  emitOrderCancelled,
} from '../../shared/realtime/index.js';
import type { OrderStatus } from '@prisma/client';
import type { Decimal } from '@prisma/client/runtime/library';
import type {
  CreateOrderInput,
  OrderResponse,
  OrderListResponse,
  OrderListQuery,
  OrderItemResponse,
} from './order.types.js';

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ORD-${timestamp}-${random}`;
}

function formatOrderItem(item: {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: Decimal;
  totalPrice: Decimal;
  product: { name: string; sku: string };
}): OrderItemResponse {
  return {
    id: item.id,
    productId: item.productId,
    productName: item.product.name,
    productSku: item.product.sku,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    totalPrice: item.totalPrice,
  };
}

export async function createOrder(
  userId: string,
  input: CreateOrderInput
): Promise<OrderResponse> {
  try {
    const productIds = input.items.map((item) => item.productId);

    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        stock: true,
      },
    });

    if (products.length !== productIds.length) {
      const foundIds = new Set(products.map((p) => p.id));
      const missingIds = productIds.filter((id) => !foundIds.has(id));
      throw new BadRequestError(
        'PRODUCTS_NOT_FOUND',
        `Products not found or inactive: ${missingIds.join(', ')}`
      );
    }

    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of input.items) {
      const product = productMap.get(item.productId);
      if (product && product.stock < item.quantity) {
        throw new BadRequestError(
          'INSUFFICIENT_STOCK',
          `Insufficient stock for product: ${product.name} (SKU: ${product.sku})`
        );
      }
    }

    const order = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;

      for (const item of input.items) {
        const product = productMap.get(item.productId)!;
        totalAmount += Number(product.price) * item.quantity;

        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      const createdOrder = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          userId,
          totalAmount,
          notes: input.notes,
          items: {
            create: input.items.map((item) => {
              const product = productMap.get(item.productId)!;
              const unitPrice = Number(product.price);
              return {
                productId: item.productId,
                quantity: item.quantity,
                unitPrice,
                totalPrice: unitPrice * item.quantity,
              };
            }),
          },
        },
        include: {
          items: {
            include: {
              product: {
                select: { name: true, sku: true },
              },
            },
          },
        },
      });

      return createdOrder;
    });

    logger.info({
      msg: 'Order created',
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId,
      itemCount: order.items.length,
    });

    // Publish ORDER_CREATED event
    publishOrderCreated({
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      totalAmount: Number(order.totalAmount),
      items: order.items.map((item) => ({
        productId: item.productId,
        productName: item.product.name,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      })),
    });

    // Send notification
    publishNotification({
      userId: order.userId,
      type: 'ORDER_CONFIRMATION',
      orderId: order.id,
      orderNumber: order.orderNumber,
      data: { totalAmount: Number(order.totalAmount) },
    });

    // Emit real-time event
    emitOrderCreated({
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      totalAmount: Number(order.totalAmount),
      itemCount: order.items.length,
      createdAt: order.createdAt,
    });

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      status: order.status,
      totalAmount: order.totalAmount,
      notes: order.notes,
      items: order.items.map(formatOrderItem),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  } catch (error) {
    if (error instanceof BadRequestError) {
      throw error;
    }

    logger.error({ msg: 'Failed to create order', error, userId });
    throw new InternalError('CREATE_ORDER_FAILED', 'Failed to create order');
  }
}

export async function getOrderById(
  orderId: string,
  userId?: string,
  isAdmin = false
): Promise<OrderResponse> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: {
              select: { name: true, sku: true },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundError('ORDER_NOT_FOUND', 'Order not found');
    }

    if (!isAdmin && order.userId !== userId) {
      throw new ForbiddenError('ACCESS_DENIED', 'Access denied to this order');
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      status: order.status,
      totalAmount: order.totalAmount,
      notes: order.notes,
      items: order.items.map(formatOrderItem),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ForbiddenError) {
      throw error;
    }

    logger.error({ msg: 'Failed to get order', error, orderId });
    throw new InternalError('GET_ORDER_FAILED', 'Failed to get order');
  }
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<OrderResponse> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { status: true },
    });

    if (!order) {
      throw new NotFoundError('ORDER_NOT_FOUND', 'Order not found');
    }

    const validTransitions: Record<OrderStatus, OrderStatus[]> = {
      PENDING: ['CONFIRMED', 'CANCELLED'],
      CONFIRMED: ['PROCESSING', 'CANCELLED'],
      PROCESSING: ['SHIPPED', 'CANCELLED'],
      SHIPPED: ['DELIVERED'],
      DELIVERED: ['REFUNDED'],
      CANCELLED: [],
      REFUNDED: [],
    };

    const allowedStatuses = validTransitions[order.status];
    if (!allowedStatuses?.includes(status)) {
      throw new BadRequestError(
        'INVALID_STATUS_TRANSITION',
        `Cannot transition from ${order.status} to ${status}`
      );
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
        items: {
          include: {
            product: {
              select: { name: true, sku: true },
            },
          },
        },
      },
    });

    logger.info({
      msg: 'Order status updated',
      orderId,
      oldStatus: order.status,
      newStatus: status,
    });

    // Publish ORDER_UPDATED event
    publishOrderUpdated({
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      userId: updated.userId,
      oldStatus: order.status,
      newStatus: status,
    });

    // Send notification based on status
    if (status === 'SHIPPED') {
      publishNotification({
        userId: updated.userId,
        type: 'ORDER_SHIPPED',
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        data: {},
      });
    } else if (status === 'DELIVERED') {
      publishNotification({
        userId: updated.userId,
        type: 'ORDER_DELIVERED',
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        data: {},
      });
    }

    // Emit real-time event
    emitOrderUpdated({
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      userId: updated.userId,
      oldStatus: order.status,
      newStatus: status,
      updatedAt: updated.updatedAt,
    });

    return {
      id: updated.id,
      orderNumber: updated.orderNumber,
      userId: updated.userId,
      status: updated.status,
      totalAmount: updated.totalAmount,
      notes: updated.notes,
      items: updated.items.map(formatOrderItem),
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof BadRequestError) {
      throw error;
    }

    logger.error({ msg: 'Failed to update order status', error, orderId });
    throw new InternalError('UPDATE_ORDER_STATUS_FAILED', 'Failed to update order status');
  }
}

export async function cancelOrder(
  orderId: string,
  userId?: string,
  isAdmin = false
): Promise<OrderResponse> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundError('ORDER_NOT_FOUND', 'Order not found');
    }

    if (!isAdmin && order.userId !== userId) {
      throw new ForbiddenError('ACCESS_DENIED', 'Access denied to this order');
    }

    if (!['PENDING', 'CONFIRMED'].includes(order.status)) {
      throw new BadRequestError(
        'ORDER_CANNOT_BE_CANCELLED',
        `Order in ${order.status} status cannot be cancelled`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }

      return tx.order.update({
        where: { id: orderId },
        data: { status: 'CANCELLED' },
        include: {
          items: {
            include: {
              product: {
                select: { name: true, sku: true },
              },
            },
          },
        },
      });
    });

    logger.info({ msg: 'Order cancelled', orderId, userId });

    // Publish ORDER_CANCELLED event
    publishOrderCancelled({
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      userId: updated.userId,
      items: updated.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    });

    // Send notification
    publishNotification({
      userId: updated.userId,
      type: 'ORDER_CANCELLED',
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      data: {},
    });

    // Emit real-time event
    emitOrderCancelled({
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      userId: updated.userId,
      cancelledAt: updated.updatedAt,
    });

    return {
      id: updated.id,
      orderNumber: updated.orderNumber,
      userId: updated.userId,
      status: updated.status,
      totalAmount: updated.totalAmount,
      notes: updated.notes,
      items: updated.items.map(formatOrderItem),
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      error instanceof ForbiddenError ||
      error instanceof BadRequestError
    ) {
      throw error;
    }

    logger.error({ msg: 'Failed to cancel order', error, orderId });
    throw new InternalError('CANCEL_ORDER_FAILED', 'Failed to cancel order');
  }
}

export async function listOrders(
  query: OrderListQuery,
  userId?: string,
  isAdmin = false
): Promise<{ orders: OrderListResponse[]; total: number }> {
  try {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: {
      userId?: string;
      status?: OrderStatus;
      createdAt?: { gte?: Date; lte?: Date };
    } = {};

    if (!isAdmin) {
      where.userId = userId;
    } else if (query.userId) {
      where.userId = query.userId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) {
        where.createdAt.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        where.createdAt.lte = new Date(query.endDate);
      }
    }

    const orderBy: { [key: string]: 'asc' | 'desc' } = {};
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    orderBy[sortBy] = sortOrder;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        select: {
          id: true,
          orderNumber: true,
          userId: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          _count: {
            select: { items: true },
          },
        },
        skip,
        take: limit,
        orderBy,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      orders: orders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        status: order.status,
        totalAmount: order.totalAmount,
        itemCount: order._count.items,
        createdAt: order.createdAt,
      })),
      total,
    };
  } catch (error) {
    logger.error({ msg: 'Failed to list orders', error });
    throw new InternalError('LIST_ORDERS_FAILED', 'Failed to list orders');
  }
}
