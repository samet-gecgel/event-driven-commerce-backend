import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
} from '../../src/modules/auth/auth.validation.js';
import {
  createProductSchema,
  updateProductSchema,
  updateStockSchema,
} from '../../src/modules/products/product.validation.js';
import {
  createOrderSchema,
  updateOrderStatusSchema,
} from '../../src/modules/orders/order.validation.js';

describe('Validation Schemas', () => {
  describe('Auth Validation', () => {
    describe('registerSchema', () => {
      it('should accept valid registration data', () => {
        const result = registerSchema.safeParse({
          email: 'test@example.com',
          password: 'Password123!',
          firstName: 'John',
          lastName: 'Doe',
        });
        expect(result.success).toBe(true);
      });

      it('should reject invalid email', () => {
        const result = registerSchema.safeParse({
          email: 'invalid-email',
          password: 'Password123!',
          firstName: 'John',
          lastName: 'Doe',
        });
        expect(result.success).toBe(false);
      });

      it('should reject short password', () => {
        const result = registerSchema.safeParse({
          email: 'test@example.com',
          password: '123',
          firstName: 'John',
          lastName: 'Doe',
        });
        expect(result.success).toBe(false);
      });

      it('should reject missing firstName', () => {
        const result = registerSchema.safeParse({
          email: 'test@example.com',
          password: 'Password123!',
          lastName: 'Doe',
        });
        expect(result.success).toBe(false);
      });
    });

    describe('loginSchema', () => {
      it('should accept valid login data', () => {
        const result = loginSchema.safeParse({
          email: 'test@example.com',
          password: 'Password123!',
        });
        expect(result.success).toBe(true);
      });

      it('should reject invalid email', () => {
        const result = loginSchema.safeParse({
          email: 'invalid',
          password: 'Password123!',
        });
        expect(result.success).toBe(false);
      });

      it('should reject empty password', () => {
        const result = loginSchema.safeParse({
          email: 'test@example.com',
          password: '',
        });
        expect(result.success).toBe(false);
      });
    });

    describe('refreshTokenSchema', () => {
      it('should accept valid refresh token', () => {
        const result = refreshTokenSchema.safeParse({
          refreshToken: 'some-valid-token',
        });
        expect(result.success).toBe(true);
      });

      it('should reject missing refresh token', () => {
        const result = refreshTokenSchema.safeParse({});
        expect(result.success).toBe(false);
      });
    });
  });

  describe('Product Validation', () => {
    describe('createProductSchema', () => {
      it('should accept valid product data', () => {
        const result = createProductSchema.safeParse({
          name: 'Test Product',
          description: 'A test product',
          price: 99.99,
          stock: 100,
          sku: 'TEST-001',
        });
        expect(result.success).toBe(true);
      });

      it('should accept product without description', () => {
        const result = createProductSchema.safeParse({
          name: 'Test Product',
          price: 99.99,
          stock: 100,
          sku: 'TEST-001',
        });
        expect(result.success).toBe(true);
      });

      it('should reject negative price', () => {
        const result = createProductSchema.safeParse({
          name: 'Test Product',
          price: -10,
          stock: 100,
          sku: 'TEST-001',
        });
        expect(result.success).toBe(false);
      });

      it('should reject negative stock', () => {
        const result = createProductSchema.safeParse({
          name: 'Test Product',
          price: 99.99,
          stock: -5,
          sku: 'TEST-001',
        });
        expect(result.success).toBe(false);
      });

      it('should reject missing SKU', () => {
        const result = createProductSchema.safeParse({
          name: 'Test Product',
          price: 99.99,
          stock: 100,
        });
        expect(result.success).toBe(false);
      });
    });

    describe('updateProductSchema', () => {
      it('should accept partial update', () => {
        const result = updateProductSchema.safeParse({
          name: 'Updated Product',
        });
        expect(result.success).toBe(true);
      });

      it('should accept price update', () => {
        const result = updateProductSchema.safeParse({
          price: 149.99,
        });
        expect(result.success).toBe(true);
      });

      it('should reject negative price', () => {
        const result = updateProductSchema.safeParse({
          price: -10,
        });
        expect(result.success).toBe(false);
      });
    });

    describe('updateStockSchema', () => {
      it('should accept increase operation', () => {
        const result = updateStockSchema.safeParse({
          quantity: 50,
          operation: 'increase',
        });
        expect(result.success).toBe(true);
      });

      it('should accept decrease operation', () => {
        const result = updateStockSchema.safeParse({
          quantity: 20,
          operation: 'decrease',
        });
        expect(result.success).toBe(true);
      });

      it('should accept set operation', () => {
        const result = updateStockSchema.safeParse({
          quantity: 100,
          operation: 'set',
        });
        expect(result.success).toBe(true);
      });

      it('should reject invalid operation', () => {
        const result = updateStockSchema.safeParse({
          quantity: 50,
          operation: 'multiply',
        });
        expect(result.success).toBe(false);
      });

      it('should reject negative quantity', () => {
        const result = updateStockSchema.safeParse({
          quantity: -5,
          operation: 'increase',
        });
        expect(result.success).toBe(false);
      });
    });
  });

  describe('Order Validation', () => {
    describe('createOrderSchema', () => {
      it('should accept valid order data', () => {
        const result = createOrderSchema.safeParse({
          items: [
            { productId: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 },
          ],
        });
        expect(result.success).toBe(true);
      });

      it('should accept order with multiple items', () => {
        const result = createOrderSchema.safeParse({
          items: [
            { productId: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 },
            { productId: '550e8400-e29b-41d4-a716-446655440001', quantity: 1 },
          ],
          notes: 'Please deliver ASAP',
        });
        expect(result.success).toBe(true);
      });

      it('should reject empty items array', () => {
        const result = createOrderSchema.safeParse({
          items: [],
        });
        expect(result.success).toBe(false);
      });

      it('should reject zero quantity', () => {
        const result = createOrderSchema.safeParse({
          items: [
            { productId: '550e8400-e29b-41d4-a716-446655440000', quantity: 0 },
          ],
        });
        expect(result.success).toBe(false);
      });

      it('should reject invalid product ID', () => {
        const result = createOrderSchema.safeParse({
          items: [{ productId: 'invalid-uuid', quantity: 2 }],
        });
        expect(result.success).toBe(false);
      });
    });

    describe('updateOrderStatusSchema', () => {
      it('should accept valid status', () => {
        const validStatuses = [
          'PENDING',
          'CONFIRMED',
          'PROCESSING',
          'SHIPPED',
          'DELIVERED',
          'CANCELLED',
          'REFUNDED',
        ];

        validStatuses.forEach((status) => {
          const result = updateOrderStatusSchema.safeParse({ status });
          expect(result.success).toBe(true);
        });
      });

      it('should reject invalid status', () => {
        const result = updateOrderStatusSchema.safeParse({
          status: 'INVALID_STATUS',
        });
        expect(result.success).toBe(false);
      });
    });
  });
});
