import { BaseWorker } from './base.worker.js';
import { QUEUE_NAMES } from '../shared/constants/index.js';
import { logger } from '../shared/logger/index.js';
import { AuditLog } from '../shared/models/index.js';
import type { AuditLogEvent } from '../shared/events/event.types.js';

class AuditWorker extends BaseWorker {
  constructor() {
    super(QUEUE_NAMES.AUDIT_LOG, 'AuditWorker');
  }

  protected async processMessage(content: unknown): Promise<void> {
    const event = content as AuditLogEvent;

    logger.info({
      msg: 'Processing audit log',
      eventId: event.eventId,
      action: event.payload.action,
      resourceType: event.payload.resourceType,
      resourceId: event.payload.resourceId,
    });

    await this.saveAuditLog(event);

    logger.info({
      msg: 'Audit log saved',
      eventId: event.eventId,
    });
  }

  private async saveAuditLog(event: AuditLogEvent): Promise<void> {
    try {
      await AuditLog.create({
        eventId: event.eventId,
        action: event.payload.action,
        userId: event.payload.userId,
        resourceType: event.payload.resourceType,
        resourceId: event.payload.resourceId,
        details: event.payload.details,
        ipAddress: event.payload.ipAddress,
        timestamp: new Date(event.timestamp),
      });
    } catch (error) {
      // Handle duplicate key error (event already processed)
      if ((error as { code?: number }).code === 11000) {
        logger.warn({ msg: 'Duplicate audit log event', eventId: event.eventId });
        return;
      }
      throw error;
    }
  }
}

const worker = new AuditWorker();

export { worker as auditWorker };
export { AuditWorker };
