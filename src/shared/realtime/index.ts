import {
  isSocketInitialized,
  emitToAdmin,
  emitToUser,
  SOCKET_EVENTS,
} from '../../config/index.js';
import { logger } from '../logger/index.js';
import type { OrderStatus } from '@prisma/client';

// Order event payloads
interface OrderCreatedPayload {
  orderId: string;
  orderNumber: string;
  userId: string;
  totalAmount: number;
  itemCount: number;
  createdAt: Date;
}

interface OrderUpdatedPayload {
  orderId: string;
  orderNumber: string;
  userId: string;
  oldStatus: OrderStatus;
  newStatus: OrderStatus;
  updatedAt: Date;
}

interface OrderCancelledPayload {
  orderId: string;
  orderNumber: string;
  userId: string;
  cancelledAt: Date;
}

interface StockAlertPayload {
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  alertType: 'low' | 'out';
}

interface NotificationPayload {
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

// Emit order created event
export function emitOrderCreated(payload: OrderCreatedPayload): void {
  if (!isSocketInitialized()) {
    logger.debug({ msg: 'Socket not initialized, skipping order created emit' });
    return;
  }

  const eventData = {
    ...payload,
    timestamp: new Date().toISOString(),
  };

  // Emit to admin dashboard
  emitToAdmin(SOCKET_EVENTS.ORDER_CREATED, eventData);

  // Emit to specific user
  emitToUser(payload.userId, SOCKET_EVENTS.ORDER_CREATED, eventData);

  logger.debug({
    msg: 'Order created event emitted',
    orderId: payload.orderId,
    orderNumber: payload.orderNumber,
  });
}

// Emit order updated event
export function emitOrderUpdated(payload: OrderUpdatedPayload): void {
  if (!isSocketInitialized()) {
    logger.debug({ msg: 'Socket not initialized, skipping order updated emit' });
    return;
  }

  const eventData = {
    ...payload,
    timestamp: new Date().toISOString(),
  };

  // Emit to admin dashboard
  emitToAdmin(SOCKET_EVENTS.ORDER_UPDATED, eventData);

  // Emit to specific user
  emitToUser(payload.userId, SOCKET_EVENTS.ORDER_UPDATED, eventData);

  logger.debug({
    msg: 'Order updated event emitted',
    orderId: payload.orderId,
    newStatus: payload.newStatus,
  });
}

// Emit order cancelled event
export function emitOrderCancelled(payload: OrderCancelledPayload): void {
  if (!isSocketInitialized()) {
    logger.debug({ msg: 'Socket not initialized, skipping order cancelled emit' });
    return;
  }

  const eventData = {
    ...payload,
    timestamp: new Date().toISOString(),
  };

  // Emit to admin dashboard
  emitToAdmin(SOCKET_EVENTS.ORDER_CANCELLED, eventData);

  // Emit to specific user
  emitToUser(payload.userId, SOCKET_EVENTS.ORDER_CANCELLED, eventData);

  logger.debug({
    msg: 'Order cancelled event emitted',
    orderId: payload.orderId,
    orderNumber: payload.orderNumber,
  });
}

// Emit stock low alert (admin only)
export function emitStockLowAlert(payload: StockAlertPayload): void {
  if (!isSocketInitialized()) {
    logger.debug({ msg: 'Socket not initialized, skipping stock alert emit' });
    return;
  }

  const eventData = {
    ...payload,
    timestamp: new Date().toISOString(),
  };

  emitToAdmin(SOCKET_EVENTS.STOCK_LOW, eventData);

  logger.debug({
    msg: 'Stock low alert emitted',
    productId: payload.productId,
    currentStock: payload.currentStock,
  });
}

// Emit stock out alert (admin only)
export function emitStockOutAlert(payload: StockAlertPayload): void {
  if (!isSocketInitialized()) {
    logger.debug({ msg: 'Socket not initialized, skipping stock out emit' });
    return;
  }

  const eventData = {
    ...payload,
    timestamp: new Date().toISOString(),
  };

  emitToAdmin(SOCKET_EVENTS.STOCK_OUT, eventData);

  logger.debug({
    msg: 'Stock out alert emitted',
    productId: payload.productId,
  });
}

// Emit notification to specific user
export function emitNotification(userId: string, payload: NotificationPayload): void {
  if (!isSocketInitialized()) {
    logger.debug({ msg: 'Socket not initialized, skipping notification emit' });
    return;
  }

  const eventData = {
    ...payload,
    timestamp: new Date().toISOString(),
  };

  emitToUser(userId, SOCKET_EVENTS.NOTIFICATION, eventData);

  logger.debug({
    msg: 'Notification emitted',
    userId,
    type: payload.type,
  });
}