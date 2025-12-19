import { startServer } from './server.js';
import {
  connectPostgres,
  disconnectPostgres,
  connectRabbitMQ,
  disconnectRabbitMQ,
  connectMongo,
  disconnectMongo,
  connectElasticsearch,
  disconnectElasticsearch,
} from './config/index.js';
import { logger } from './shared/logger/index.js';

async function bootstrap(): Promise<void> {
  try {
    await connectPostgres();

    // MongoDB is optional - audit logs won't be persisted if not available
    try {
      await connectMongo();
    } catch {
      logger.warn('MongoDB not available, audit logs will not be persisted');
    }

    // RabbitMQ is optional - app works without it
    try {
      await connectRabbitMQ();
    } catch {
      logger.warn('RabbitMQ not available, events will not be published');
    }

    // Elasticsearch is optional - search features disabled if not available
    try {
      await connectElasticsearch();
    } catch {
      logger.warn('Elasticsearch not available, search features will be disabled');
    }

    startServer();
  } catch (error) {
    logger.fatal({ msg: 'Failed to start application', error });
    process.exit(1);
  }
}

bootstrap();

// Graceful shutdown
async function shutdown(): Promise<void> {
  logger.info('Shutting down gracefully...');
  await disconnectElasticsearch();
  await disconnectRabbitMQ();
  await disconnectMongo();
  await disconnectPostgres();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
