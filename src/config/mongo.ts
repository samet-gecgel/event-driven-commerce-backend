import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../shared/logger/index.js';

export async function connectMongo(): Promise<void> {
  try {
    await mongoose.connect(env.MONGO_URI);

    logger.info('MongoDB connected successfully');

    mongoose.connection.on('error', (err) => {
      logger.error({ msg: 'MongoDB connection error', error: err });
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });
  } catch (error) {
    logger.error({ msg: 'MongoDB connection failed', error });
    throw error;
  }
}

export async function disconnectMongo(): Promise<void> {
  try {
    await mongoose.disconnect();
    logger.info('MongoDB disconnected');
  } catch (error) {
    logger.error({ msg: 'MongoDB disconnect error', error });
  }
}

export { mongoose };
