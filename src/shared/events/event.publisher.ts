import { v4 as uuidv4 } from 'uuid';
import { getChannel, isRabbitMQConnected } from '../../config/index.js';
import { logger } from '../logger/index.js';
import { QUEUE_NAMES } from '../constants/index.js';
import type {
  OrderCreatedEvent,
  OrderUpdatedEvent,
  OrderCancelledEvent,
  StockUpdateEvent,
  NotificationEvent,
  AuditLogEvent,
} from './event.types.js';

function publishToQueue(queue: string, message: object): boolean {
  if (!isRabbitMQConnected()) {
    logger.warn({ msg: 'RabbitMQ not connected, event not published', queue });
    return false;
  }

  try {
    const channel = getChannel();
    const buffer = Buffer.from(JSON.stringify(message));

    channel.sendToQueue(queue, buffer, {
      persistent: true,
      contentType: 'application/json',
    });

    logger.debug({ msg: 'Event published', queue, eventType: (message as { eventType?: string }).eventType });
    return true;
  } catch (error) {
    logger.error({ msg: 'Failed to publish event', error, queue });
    return false;
  }
}

export function publishOrderCreated(
  payload: OrderCreatedEvent['payload'],
  correlationId?: string
): boolean {
  const event: OrderCreatedEvent = {
    eventId: uuidv4(),
    eventType: 'ORDER_CREATED',
    timestamp: new Date().toISOString(),
    correlationId,
    payload,
  };

  return publishToQueue(QUEUE_NAMES.ORDER_CREATED, event);
}

export function publishOrderUpdated(
  payload: OrderUpdatedEvent['payload'],
  correlationId?: string
): boolean {
  const event: OrderUpdatedEvent = {
    eventId: uuidv4(),
    eventType: 'ORDER_UPDATED',
    timestamp: new Date().toISOString(),
    correlationId,
    payload,
  };

  return publishToQueue(QUEUE_NAMES.ORDER_UPDATED, event);
}

export function publishOrderCancelled(
  payload: OrderCancelledEvent['payload'],
  correlationId?: string
): boolean {
  const event: OrderCancelledEvent = {
    eventId: uuidv4(),
    eventType: 'ORDER_CANCELLED',
    timestamp: new Date().toISOString(),
    correlationId,
    payload,
  };

  return publishToQueue(QUEUE_NAMES.ORDER_CANCELLED, event);
}

export function publishStockUpdate(
  payload: StockUpdateEvent['payload'],
  correlationId?: string
): boolean {
  const event: StockUpdateEvent = {
    eventId: uuidv4(),
    eventType: 'STOCK_UPDATE',
    timestamp: new Date().toISOString(),
    correlationId,
    payload,
  };

  return publishToQueue(QUEUE_NAMES.STOCK_UPDATE, event);
}

export function publishNotification(
  payload: NotificationEvent['payload'],
  correlationId?: string
): boolean {
  const event: NotificationEvent = {
    eventId: uuidv4(),
    eventType: 'NOTIFICATION_SEND',
    timestamp: new Date().toISOString(),
    correlationId,
    payload,
  };

  return publishToQueue(QUEUE_NAMES.NOTIFICATION_SEND, event);
}

export function publishAuditLog(
  payload: AuditLogEvent['payload'],
  correlationId?: string
): boolean {
  const event: AuditLogEvent = {
    eventId: uuidv4(),
    eventType: 'AUDIT_LOG',
    timestamp: new Date().toISOString(),
    correlationId,
    payload,
  };

  return publishToQueue(QUEUE_NAMES.AUDIT_LOG, event);
}
