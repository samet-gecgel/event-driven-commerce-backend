import { BaseWorker } from './base.worker.js';
import { QUEUE_NAMES } from '../shared/constants/index.js';
import { logger } from '../shared/logger/index.js';
import type { NotificationEvent } from '../shared/events/event.types.js';

class NotificationWorker extends BaseWorker {
  constructor() {
    super(QUEUE_NAMES.NOTIFICATION_SEND, 'NotificationWorker');
  }

  protected async processMessage(content: unknown): Promise<void> {
    const event = content as NotificationEvent;

    logger.info({
      msg: 'Processing notification',
      eventId: event.eventId,
      userId: event.payload.userId,
      type: event.payload.type,
      orderId: event.payload.orderId,
    });

    // Simulate sending notification (email, push, etc.)
    await this.sendNotification(event.payload);

    logger.info({
      msg: 'Notification sent',
      eventId: event.eventId,
      type: event.payload.type,
    });
  }

  private async sendNotification(
    payload: NotificationEvent['payload']
  ): Promise<void> {
    // In a real application, this would:
    // - Send email via SendGrid, SES, etc.
    // - Send push notification via Firebase, etc.
    // - Send SMS via Twilio, etc.

    const messages: Record<NotificationEvent['payload']['type'], string> = {
      ORDER_CONFIRMATION: `Your order ${payload.orderNumber} has been confirmed!`,
      ORDER_SHIPPED: `Your order ${payload.orderNumber} has been shipped!`,
      ORDER_DELIVERED: `Your order ${payload.orderNumber} has been delivered!`,
      ORDER_CANCELLED: `Your order ${payload.orderNumber} has been cancelled.`,
    };

    const message = messages[payload.type];

    logger.info({
      msg: 'Notification content',
      userId: payload.userId,
      notificationType: payload.type,
      message,
    });

    // Simulate async operation
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

// Start worker if run directly
const worker = new NotificationWorker();

export { worker as notificationWorker };
export { NotificationWorker };
