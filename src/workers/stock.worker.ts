import { BaseWorker } from './base.worker.js';
import { QUEUE_NAMES } from '../shared/constants/index.js';
import { logger } from '../shared/logger/index.js';
import { publishAuditLog } from '../shared/events/index.js';
import type { StockUpdateEvent } from '../shared/events/event.types.js';

class StockWorker extends BaseWorker {
  constructor() {
    super(QUEUE_NAMES.STOCK_UPDATE, 'StockWorker');
  }

  protected async processMessage(content: unknown): Promise<void> {
    const event = content as StockUpdateEvent;

    logger.info({
      msg: 'Processing stock update event',
      eventId: event.eventId,
      productId: event.payload.productId,
      productName: event.payload.productName,
      previousStock: event.payload.previousStock,
      newStock: event.payload.newStock,
      reason: event.payload.reason,
    });

    // Check for low stock alerts
    if (event.payload.newStock <= 10 && event.payload.previousStock > 10) {
      logger.warn({
        msg: 'Low stock alert',
        productId: event.payload.productId,
        productName: event.payload.productName,
        currentStock: event.payload.newStock,
      });

      // In a real application, this would:
      // - Send alert to admin
      // - Trigger reorder process
      // - Update dashboard
    }

    // Check for out of stock
    if (event.payload.newStock === 0) {
      logger.warn({
        msg: 'Product out of stock',
        productId: event.payload.productId,
        productName: event.payload.productName,
      });
    }

    // Log to audit
    publishAuditLog({
      action: 'STOCK_UPDATED',
      resourceType: 'Product',
      resourceId: event.payload.productId,
      details: {
        productName: event.payload.productName,
        previousStock: event.payload.previousStock,
        newStock: event.payload.newStock,
        reason: event.payload.reason,
        orderId: event.payload.orderId,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

const worker = new StockWorker();

export { worker as stockWorker };
export { StockWorker };
