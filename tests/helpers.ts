import jwt from 'jsonwebtoken';
import { Decimal } from '@prisma/client/runtime/library';

export const testUser = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'test@example.com',
  password: '$2b$10$abcdefghijklmnopqrstuv', // hashed 'password123'
  firstName: 'Test',
  lastName: 'User',
  role: 'USER' as const,
  isActive: true,
  refreshToken: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testAdmin = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  email: 'admin@example.com',
  password: '$2b$10$abcdefghijklmnopqrstuv',
  firstName: 'Admin',
  lastName: 'User',
  role: 'ADMIN' as const,
  isActive: true,
  refreshToken: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testProduct = {
  id: '550e8400-e29b-41d4-a716-446655440002',
  name: 'Test Product',
  description: 'A test product',
  price: new Decimal(99.99),
  stock: 100,
  sku: 'TEST-001',
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testOrder = {
  id: '550e8400-e29b-41d4-a716-446655440003',
  orderNumber: 'ORD-20240101-ABC123',
  userId: testUser.id,
  status: 'PENDING' as const,
  totalAmount: new Decimal(199.98),
  notes: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testOrderItem = {
  id: '550e8400-e29b-41d4-a716-446655440004',
  orderId: testOrder.id,
  productId: testProduct.id,
  quantity: 2,
  unitPrice: new Decimal(99.99),
  totalPrice: new Decimal(199.98),
};

export function generateToken(user: typeof testUser | typeof testAdmin): string {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'test-secret-key-for-testing-purposes-only-min-32-chars',
    { expiresIn: '15m' }
  );
}

export function generateRefreshToken(user: typeof testUser | typeof testAdmin): string {
  return jwt.sign(
    { userId: user.id, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-key-for-testing-min-32-chars',
    { expiresIn: '7d' }
  );
}
