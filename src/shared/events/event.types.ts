import type { OrderStatus } from '@prisma/client';

export interface BaseEvent {
  eventId: string;
  eventType: string;
  timestamp: string;
  correlationId?: string;
}

export interface OrderCreatedEvent extends BaseEvent {
  eventType: 'ORDER_CREATED';
  payload: {
    orderId: string;
    orderNumber: string;
    userId: string;
    totalAmount: number;
    items: Array<{
      productId: string;
      productName: string;
      quantity: number;
      unitPrice: number;
    }>;
  };
}

export interface OrderUpdatedEvent extends BaseEvent {
  eventType: 'ORDER_UPDATED';
  payload: {
    orderId: string;
    orderNumber: string;
    userId: string;
    oldStatus: OrderStatus;
    newStatus: OrderStatus;
  };
}

export interface OrderCancelledEvent extends BaseEvent {
  eventType: 'ORDER_CANCELLED';
  payload: {
    orderId: string;
    orderNumber: string;
    userId: string;
    items: Array<{
      productId: string;
      quantity: number;
    }>;
  };
}

export interface StockUpdateEvent extends BaseEvent {
  eventType: 'STOCK_UPDATE';
  payload: {
    productId: string;
    productName: string;
    previousStock: number;
    newStock: number;
    reason: 'ORDER_CREATED' | 'ORDER_CANCELLED' | 'MANUAL_ADJUSTMENT';
    orderId?: string;
  };
}

export interface NotificationEvent extends BaseEvent {
  eventType: 'NOTIFICATION_SEND';
  payload: {
    userId: string;
    type: 'ORDER_CONFIRMATION' | 'ORDER_SHIPPED' | 'ORDER_DELIVERED' | 'ORDER_CANCELLED';
    orderId: string;
    orderNumber: string;
    data: Record<string, unknown>;
  };
}

export interface AuditLogEvent extends BaseEvent {
  eventType: 'AUDIT_LOG';
  payload: {
    action: string;
    userId?: string;
    resourceType: string;
    resourceId: string;
    details: Record<string, unknown>;
    ipAddress?: string;
  };
}

export type AppEvent =
  | OrderCreatedEvent
  | OrderUpdatedEvent
  | OrderCancelledEvent
  | StockUpdateEvent
  | NotificationEvent
  | AuditLogEvent;
