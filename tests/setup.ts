import { beforeAll, afterAll, beforeEach, vi } from 'vitest';

// Mock environment variables - must be 32+ chars for JWT_SECRET
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.MONGO_URI = 'mongodb://localhost:27017/test';
process.env.RABBITMQ_URL = 'amqp://localhost:5672';
process.env.JWT_SECRET = 'test-secret-key-for-testing-purposes-only-min-32-chars';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-for-testing-min-32-chars';
process.env.JWT_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.CORS_ORIGIN = '*';
process.env.API_PREFIX = '/api/v1';
process.env.LOG_LEVEL = 'silent';

// Mock Prisma
vi.mock('../src/config/postgres.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    product: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    order: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    orderItem: {
      findMany: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback({
      product: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      order: {
        create: vi.fn(),
        update: vi.fn(),
      },
      orderItem: {
        createMany: vi.fn(),
      },
    })),
  },
  connectPostgres: vi.fn(),
  disconnectPostgres: vi.fn(),
}));

// Mock RabbitMQ
vi.mock('../src/config/rabbitmq.js', () => ({
  getChannel: vi.fn(() => null),
  connectRabbitMQ: vi.fn(),
  disconnectRabbitMQ: vi.fn(),
  isConnected: vi.fn(() => false),
}));

// Mock MongoDB
vi.mock('../src/config/mongo.js', () => ({
  connectMongo: vi.fn(),
  disconnectMongo: vi.fn(),
  mongoose: {
    connection: {
      readyState: 0,
    },
  },
}));

// Mock event publisher
vi.mock('../src/shared/events/event.publisher.js', () => ({
  publishOrderCreated: vi.fn(),
  publishOrderUpdated: vi.fn(),
  publishOrderCancelled: vi.fn(),
  publishAuditLog: vi.fn(),
}));

beforeAll(() => {
  // Setup before all tests
});

afterAll(() => {
  // Cleanup after all tests
});

beforeEach(() => {
  // Reset mocks before each test
  vi.clearAllMocks();
});
