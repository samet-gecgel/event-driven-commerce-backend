import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { Decimal } from '@prisma/client/runtime/library';
import { app } from '../src/app.js';
import { prisma } from '../src/config/postgres.js';
import { testUser, testAdmin, testProduct, testOrder, generateToken } from './helpers.js';

describe('Order Module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/v1/orders', () => {
    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .post('/api/v1/orders')
        .send({
          items: [{ productId: testProduct.id, quantity: 2 }],
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should return 422 for empty items', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [] });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });

    it('should return 422 for invalid quantity', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({
          items: [{ productId: testProduct.id, quantity: 0 }],
        });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });

    it('should return 422 for invalid product ID', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({
          items: [{ productId: 'invalid-uuid', quantity: 2 }],
        });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/orders/my-orders', () => {
    it('should return 401 without authentication', async () => {
      const response = await request(app).get('/api/v1/orders/my-orders');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/orders/:id', () => {
    it('should get order by ID for owner', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);
      vi.mocked(prisma.order.findUnique).mockResolvedValue({
        ...testOrder,
        items: [],
      });

      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should allow admin to view any order', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.order.findUnique).mockResolvedValue({
        ...testOrder,
        items: [],
      });

      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}`);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/orders (Admin)', () => {
    it('should return 403 for non-admin', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/orders/:id/status (Admin)', () => {
    it('should update order status as admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.order.findUnique).mockResolvedValue({
        ...testOrder,
        items: [],
      });
      vi.mocked(prisma.order.update).mockResolvedValue({
        ...testOrder,
        status: 'CONFIRMED',
        items: [],
      });

      const response = await request(app)
        .patch(`/api/v1/orders/${testOrder.id}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'CONFIRMED' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 403 for non-admin', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .patch(`/api/v1/orders/${testOrder.id}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'CONFIRMED' });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('should return 422 for invalid status', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);

      const response = await request(app)
        .patch(`/api/v1/orders/${testOrder.id}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'INVALID_STATUS' });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });
  });
});
