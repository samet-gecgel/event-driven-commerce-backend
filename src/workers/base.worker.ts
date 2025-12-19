import amqp from 'amqplib';
import type { Channel, ConsumeMessage } from 'amqplib';
import { env } from '../config/env.js';
import { logger } from '../shared/logger/index.js';

export abstract class BaseWorker {
  protected channel: Channel | null = null;
  protected queueName: string;
  protected workerName: string;

  constructor(queueName: string, workerName: string) {
    this.queueName = queueName;
    this.workerName = workerName;
  }

  async start(): Promise<void> {
    try {
      const connection = await amqp.connect(env.RABBITMQ_URL);
      this.channel = await connection.createChannel();

      await this.channel.assertQueue(this.queueName, { durable: true });
      await this.channel.prefetch(1);

      logger.info({ msg: `${this.workerName} started`, queue: this.queueName });

      this.channel.consume(this.queueName, async (msg) => {
        if (msg) {
          await this.handleMessage(msg);
        }
      });

      connection.on('error', (err) => {
        logger.error({ msg: `${this.workerName} connection error`, error: err });
      });

      connection.on('close', () => {
        logger.warn({ msg: `${this.workerName} connection closed` });
      });
    } catch (error) {
      logger.error({ msg: `${this.workerName} failed to start`, error });
      throw error;
    }
  }

  private async handleMessage(msg: ConsumeMessage): Promise<void> {
    try {
      const content = JSON.parse(msg.content.toString());

      logger.debug({
        msg: `${this.workerName} received message`,
        eventType: content.eventType,
        eventId: content.eventId,
      });

      await this.processMessage(content);

      this.channel?.ack(msg);

      logger.debug({
        msg: `${this.workerName} processed message`,
        eventId: content.eventId,
      });
    } catch (error) {
      logger.error({
        msg: `${this.workerName} failed to process message`,
        error,
      });

      // Reject and requeue on failure
      this.channel?.nack(msg, false, true);
    }
  }

  protected abstract processMessage(content: unknown): Promise<void>;
}
