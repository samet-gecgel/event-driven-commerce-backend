import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/postgres.js';
import { testUser, testAdmin, testProduct, generateToken } from './helpers.js';

describe('Product Module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/v1/products', () => {
    it('should list products without authentication', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([testProduct]);
      vi.mocked(prisma.product.count).mockResolvedValue(1);

      const response = await request(app).get('/api/v1/products');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta).toBeDefined();
    });

    it('should filter products by search', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([testProduct]);
      vi.mocked(prisma.product.count).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/products')
        .query({ search: 'Test' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should filter products by price range', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([testProduct]);
      vi.mocked(prisma.product.count).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/products')
        .query({ minPrice: '50', maxPrice: '150' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should paginate results', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([testProduct]);
      vi.mocked(prisma.product.count).mockResolvedValue(50);

      const response = await request(app)
        .get('/api/v1/products')
        .query({ page: '2', limit: '10' });

      expect(response.status).toBe(200);
      expect(response.body.meta.page).toBe(2);
      expect(response.body.meta.limit).toBe(10);
    });
  });

  describe('GET /api/v1/products/:id', () => {
    it('should get a product by ID', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(testProduct);

      const response = await request(app).get(`/api/v1/products/${testProduct.id}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testProduct.id);
    });

    it('should return 422 for invalid UUID', async () => {
      const response = await request(app).get('/api/v1/products/invalid-uuid');

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/products', () => {
    it('should create a product as admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.product.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.product.create).mockResolvedValue(testProduct);

      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'New Product',
          description: 'A new product',
          price: 99.99,
          stock: 100,
          sku: 'NEW-001',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
    });

    it('should return 403 for non-admin user', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'New Product',
          price: 99.99,
          stock: 100,
          sku: 'NEW-001',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .post('/api/v1/products')
        .send({
          name: 'New Product',
          price: 99.99,
          stock: 100,
          sku: 'NEW-001',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should return 422 for invalid product data', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);

      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'A', // Too short
          price: -10, // Negative
          stock: -5, // Negative
          sku: 'N', // Too short
        });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/products/:id', () => {
    it('should update a product as admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.product.findUnique).mockResolvedValue(testProduct);
      vi.mocked(prisma.product.update).mockResolvedValue({
        ...testProduct,
        name: 'Updated Product',
      });

      const response = await request(app)
        .patch(`/api/v1/products/${testProduct.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Updated Product' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

  });

  describe('DELETE /api/v1/products/:id', () => {
    it('should delete a product as admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.product.findUnique).mockResolvedValue(testProduct);
      vi.mocked(prisma.product.delete).mockResolvedValue(testProduct);

      const response = await request(app)
        .delete(`/api/v1/products/${testProduct.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(204);
    });
  });

  describe('PATCH /api/v1/products/:id/stock', () => {
    it('should increase stock as admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.product.findUnique).mockResolvedValue(testProduct);
      vi.mocked(prisma.product.update).mockResolvedValue({
        ...testProduct,
        stock: 150,
      });

      const response = await request(app)
        .patch(`/api/v1/products/${testProduct.id}/stock`)
        .set('Authorization', `Bearer ${token}`)
        .send({ quantity: 50, operation: 'increase' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should decrease stock as admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.product.findUnique).mockResolvedValue(testProduct);
      vi.mocked(prisma.product.update).mockResolvedValue({
        ...testProduct,
        stock: 50,
      });

      const response = await request(app)
        .patch(`/api/v1/products/${testProduct.id}/stock`)
        .set('Authorization', `Bearer ${token}`)
        .send({ quantity: 50, operation: 'decrease' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

  });
});
