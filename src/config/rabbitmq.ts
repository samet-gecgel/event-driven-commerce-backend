import amqp from 'amqplib';
import { env } from './env.js';
import { logger } from '../shared/logger/index.js';
import { QUEUE_NAMES } from '../shared/constants/index.js';

let connection: Awaited<ReturnType<typeof amqp.connect>> | null = null;
let channel: Awaited<ReturnType<Awaited<ReturnType<typeof amqp.connect>>['createChannel']>> | null = null;

export async function connectRabbitMQ(): Promise<void> {
  try {
    connection = await amqp.connect(env.RABBITMQ_URL);
    channel = await connection.createChannel();

    // Assert queues
    const queues = Object.values(QUEUE_NAMES);
    for (const queue of queues) {
      await channel.assertQueue(queue, { durable: true });
    }

    logger.info('RabbitMQ connected successfully');

    connection.on('error', (err: Error) => {
      logger.error({ msg: 'RabbitMQ connection error', error: err });
    });

    connection.on('close', () => {
      logger.warn('RabbitMQ connection closed');
      channel = null;
      connection = null;
    });
  } catch (error) {
    logger.error({ msg: 'RabbitMQ connection failed', error });
    throw error;
  }
}

export async function disconnectRabbitMQ(): Promise<void> {
  try {
    if (channel) {
      await channel.close();
      channel = null;
    }
    if (connection) {
      await connection.close();
      connection = null;
    }
    logger.info('RabbitMQ disconnected');
  } catch (error) {
    logger.error({ msg: 'RabbitMQ disconnect error', error });
  }
}

export function getChannel(): NonNullable<typeof channel> {
  if (!channel) {
    throw new Error('RabbitMQ channel not initialized');
  }
  return channel;
}

export function isConnected(): boolean {
  return connection !== null && channel !== null;
}
