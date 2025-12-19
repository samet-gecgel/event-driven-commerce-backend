import { connectMongo, disconnectMongo } from './config/mongo.js';
import { logger } from './shared/logger/index.js';
import {
  stockWorker,
  notificationWorker,
  auditWorker,
  orderCreatedWorker,
  orderUpdatedWorker,
  orderCancelledWorker,
} from './workers/index.js';

const workers = [
  { name: 'StockWorker', instance: stockWorker },
  { name: 'NotificationWorker', instance: notificationWorker },
  { name: 'AuditWorker', instance: auditWorker },
  { name: 'OrderCreatedWorker', instance: orderCreatedWorker },
  { name: 'OrderUpdatedWorker', instance: orderUpdatedWorker },
  { name: 'OrderCancelledWorker', instance: orderCancelledWorker },
];

async function startWorkers(): Promise<void> {
  try {
    // Connect to MongoDB for audit logs
    await connectMongo();
    logger.info({ msg: 'MongoDB connected for workers' });

    // Start all workers
    const startPromises = workers.map(async ({ name, instance }) => {
      try {
        await instance.start();
        logger.info({ msg: `${name} started successfully` });
      } catch (error) {
        logger.error({ msg: `Failed to start ${name}`, error });
        throw error;
      }
    });

    await Promise.all(startPromises);

    logger.info({ msg: 'All workers started successfully', workerCount: workers.length });
  } catch (error) {
    logger.error({ msg: 'Failed to start workers', error });
    process.exit(1);
  }
}

async function shutdown(): Promise<void> {
  logger.info({ msg: 'Shutting down workers...' });

  try {
    await disconnectMongo();
    logger.info({ msg: 'MongoDB disconnected' });
  } catch (error) {
    logger.error({ msg: 'Error during shutdown', error });
  }

  process.exit(0);
}

// Handle graceful shutdown
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start workers
startWorkers();