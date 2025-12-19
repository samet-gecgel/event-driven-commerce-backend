import { Client } from '@elastic/elasticsearch';
import { env } from './env.js';
import { logger } from '../shared/logger/index.js';

let client: Client | null = null;

export const INDICES = {
  PRODUCTS: 'products',
  ORDERS: 'orders',
} as const;

export async function connectElasticsearch(): Promise<void> {
  if (!env.ELASTICSEARCH_URL) {
    logger.warn({ msg: 'Elasticsearch URL not configured, search features disabled' });
    return;
  }

  try {
    client = new Client({
      node: env.ELASTICSEARCH_URL,
      requestTimeout: 10000,
      maxRetries: 3,
    });

    // Check connection
    const info = await client.info();
    logger.info({
      msg: 'Elasticsearch connected',
      version: info.version.number,
      cluster: info.cluster_name,
    });

    // Initialize indices
    await initializeIndices();
  } catch (error) {
    logger.error({ msg: 'Failed to connect to Elasticsearch', error });
    client = null;
    throw error;
  }
}

export async function disconnectElasticsearch(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    logger.info({ msg: 'Elasticsearch disconnected' });
  }
}

export function getElasticClient(): Client | null {
  return client;
}

export function isElasticsearchConnected(): boolean {
  return client !== null;
}

async function initializeIndices(): Promise<void> {
  if (!client) return;

  // Products index
  const productsExists = await client.indices.exists({ index: INDICES.PRODUCTS });
  if (!productsExists) {
    await client.indices.create({
      index: INDICES.PRODUCTS,
      settings: {
        number_of_shards: 1,
        number_of_replicas: 0,
        analysis: {
          analyzer: {
            product_analyzer: {
              type: 'custom',
              tokenizer: 'standard',
              filter: ['lowercase', 'asciifolding'],
            },
          },
        },
      },
      mappings: {
        properties: {
          id: { type: 'keyword' },
          name: {
            type: 'text',
            analyzer: 'product_analyzer',
            fields: {
              keyword: { type: 'keyword' },
            },
          },
          description: {
            type: 'text',
            analyzer: 'product_analyzer',
          },
          sku: { type: 'keyword' },
          price: { type: 'float' },
          stock: { type: 'integer' },
          isActive: { type: 'boolean' },
          createdAt: { type: 'date' },
          updatedAt: { type: 'date' },
        },
      },
    });
    logger.info({ msg: 'Products index created' });
  }

  // Orders index
  const ordersExists = await client.indices.exists({ index: INDICES.ORDERS });
  if (!ordersExists) {
    await client.indices.create({
      index: INDICES.ORDERS,
      settings: {
        number_of_shards: 1,
        number_of_replicas: 0,
      },
      mappings: {
        properties: {
          id: { type: 'keyword' },
          orderNumber: { type: 'keyword' },
          userId: { type: 'keyword' },
          status: { type: 'keyword' },
          totalAmount: { type: 'float' },
          itemCount: { type: 'integer' },
          items: {
            type: 'nested',
            properties: {
              productId: { type: 'keyword' },
              productName: { type: 'text' },
              quantity: { type: 'integer' },
              unitPrice: { type: 'float' },
            },
          },
          createdAt: { type: 'date' },
          updatedAt: { type: 'date' },
        },
      },
    });
    logger.info({ msg: 'Orders index created' });
  }
}
