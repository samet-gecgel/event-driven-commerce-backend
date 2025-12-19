import { BaseWorker } from './base.worker.js';
import { QUEUE_NAMES } from '../shared/constants/index.js';
import { logger } from '../shared/logger/index.js';
import { publishAuditLog } from '../shared/events/index.js';
import { OrderEvent } from '../shared/models/index.js';
import type {
  OrderCreatedEvent,
  OrderUpdatedEvent,
  OrderCancelledEvent,
} from '../shared/events/event.types.js';

class OrderCreatedWorker extends BaseWorker {
  constructor() {
    super(QUEUE_NAMES.ORDER_CREATED, 'OrderCreatedWorker');
  }

  protected async processMessage(content: unknown): Promise<void> {
    const event = content as OrderCreatedEvent;

    logger.info({
      msg: 'Processing order created event',
      eventId: event.eventId,
      orderId: event.payload.orderId,
      orderNumber: event.payload.orderNumber,
    });

    // Save order event to MongoDB
    await this.saveOrderEvent(event);

    // Log to audit
    publishAuditLog({
      action: 'ORDER_CREATED',
      userId: event.payload.userId,
      resourceType: 'Order',
      resourceId: event.payload.orderId,
      details: {
        orderNumber: event.payload.orderNumber,
        totalAmount: event.payload.totalAmount,
        itemCount: event.payload.items.length,
      },
    });
  }

  private async saveOrderEvent(event: OrderCreatedEvent): Promise<void> {
    try {
      await OrderEvent.create({
        eventId: event.eventId,
        eventType: 'ORDER_CREATED',
        orderId: event.payload.orderId,
        orderNumber: event.payload.orderNumber,
        userId: event.payload.userId,
        payload: event.payload,
        timestamp: new Date(event.timestamp),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        logger.warn({ msg: 'Duplicate order event', eventId: event.eventId });
        return;
      }
      throw error;
    }
  }
}

class OrderUpdatedWorker extends BaseWorker {
  constructor() {
    super(QUEUE_NAMES.ORDER_UPDATED, 'OrderUpdatedWorker');
  }

  protected async processMessage(content: unknown): Promise<void> {
    const event = content as OrderUpdatedEvent;

    logger.info({
      msg: 'Processing order updated event',
      eventId: event.eventId,
      orderId: event.payload.orderId,
      oldStatus: event.payload.oldStatus,
      newStatus: event.payload.newStatus,
    });

    // Save order event to MongoDB
    await this.saveOrderEvent(event);

    // Log to audit
    publishAuditLog({
      action: 'ORDER_STATUS_CHANGED',
      userId: event.payload.userId,
      resourceType: 'Order',
      resourceId: event.payload.orderId,
      details: {
        orderNumber: event.payload.orderNumber,
        oldStatus: event.payload.oldStatus,
        newStatus: event.payload.newStatus,
      },
    });
  }

  private async saveOrderEvent(event: OrderUpdatedEvent): Promise<void> {
    try {
      await OrderEvent.create({
        eventId: event.eventId,
        eventType: 'ORDER_UPDATED',
        orderId: event.payload.orderId,
        orderNumber: event.payload.orderNumber,
        userId: event.payload.userId,
        payload: event.payload,
        timestamp: new Date(event.timestamp),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        logger.warn({ msg: 'Duplicate order event', eventId: event.eventId });
        return;
      }
      throw error;
    }
  }
}

class OrderCancelledWorker extends BaseWorker {
  constructor() {
    super(QUEUE_NAMES.ORDER_CANCELLED, 'OrderCancelledWorker');
  }

  protected async processMessage(content: unknown): Promise<void> {
    const event = content as OrderCancelledEvent;

    logger.info({
      msg: 'Processing order cancelled event',
      eventId: event.eventId,
      orderId: event.payload.orderId,
    });

    // Save order event to MongoDB
    await this.saveOrderEvent(event);

    // Log to audit
    publishAuditLog({
      action: 'ORDER_CANCELLED',
      userId: event.payload.userId,
      resourceType: 'Order',
      resourceId: event.payload.orderId,
      details: {
        orderNumber: event.payload.orderNumber,
        restoredItems: event.payload.items,
      },
    });
  }

  private async saveOrderEvent(event: OrderCancelledEvent): Promise<void> {
    try {
      await OrderEvent.create({
        eventId: event.eventId,
        eventType: 'ORDER_CANCELLED',
        orderId: event.payload.orderId,
        orderNumber: event.payload.orderNumber,
        userId: event.payload.userId,
        payload: event.payload,
        timestamp: new Date(event.timestamp),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        logger.warn({ msg: 'Duplicate order event', eventId: event.eventId });
        return;
      }
      throw error;
    }
  }
}

const orderCreatedWorker = new OrderCreatedWorker();
const orderUpdatedWorker = new OrderUpdatedWorker();
const orderCancelledWorker = new OrderCancelledWorker();

export { orderCreatedWorker, orderUpdatedWorker, orderCancelledWorker };
export { OrderCreatedWorker, OrderUpdatedWorker, OrderCancelledWorker };
