import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { app } from '../src/app.js';
import { prisma } from '../src/config/postgres.js';
import { testUser, testAdmin, generateToken } from './helpers.js';

describe('User Module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/v1/users/profile', () => {
    it('should return 401 without authentication', async () => {
      const response = await request(app).get('/api/v1/users/profile');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should return 401 with invalid token', async () => {
      const response = await request(app)
        .get('/api/v1/users/profile')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/users/profile', () => {
    it('should update user profile', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);
      vi.mocked(prisma.user.update).mockResolvedValue({
        ...testUser,
        firstName: 'Updated',
        lastName: 'Name',
      });

      const response = await request(app)
        .patch('/api/v1/users/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({
          firstName: 'Updated',
          lastName: 'Name',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .patch('/api/v1/users/profile')
        .send({
          firstName: 'Updated',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/users/change-password', () => {
    it('should change password with correct current password', async () => {
      const token = generateToken(testUser);
      const hashedPassword = await bcrypt.hash('OldPassword123!', 10);
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        ...testUser,
        password: hashedPassword,
      });
      vi.mocked(prisma.user.update).mockResolvedValue(testUser);

      const response = await request(app)
        .post('/api/v1/users/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: 'OldPassword123!',
          newPassword: 'NewPassword123!',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .post('/api/v1/users/change-password')
        .send({
          currentPassword: 'OldPassword123!',
          newPassword: 'NewPassword123!',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/users (Admin)', () => {
    it('should list all users for admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.user.findMany).mockResolvedValue([testUser, testAdmin]);
      vi.mocked(prisma.user.count).mockResolvedValue(2);

      const response = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
    });

    it('should return 403 for non-admin', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('should filter users by role', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.user.findMany).mockResolvedValue([testAdmin]);
      vi.mocked(prisma.user.count).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/users')
        .query({ role: 'ADMIN' })
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should search users', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testAdmin);
      vi.mocked(prisma.user.findMany).mockResolvedValue([testUser]);
      vi.mocked(prisma.user.count).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/users')
        .query({ search: 'test' })
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/v1/users/:id (Admin)', () => {
    it('should get user by ID for admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique)
        .mockResolvedValueOnce(testAdmin) // Auth check
        .mockResolvedValueOnce(testUser); // Get user

      const response = await request(app)
        .get(`/api/v1/users/${testUser.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 403 for non-admin', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .get(`/api/v1/users/${testAdmin.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/users/:id (Admin)', () => {
    it('should update user as admin', async () => {
      const token = generateToken(testAdmin);
      vi.mocked(prisma.user.findUnique)
        .mockResolvedValueOnce(testAdmin) // Auth check
        .mockResolvedValueOnce(testUser); // Get user
      vi.mocked(prisma.user.update).mockResolvedValue({
        ...testUser,
        role: 'ADMIN',
      });

      const response = await request(app)
        .patch(`/api/v1/users/${testUser.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'ADMIN' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 403 for non-admin', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .patch(`/api/v1/users/${testAdmin.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'ADMIN' });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/v1/users/:id (Admin)', () => {
    it('should return 403 for non-admin', async () => {
      const token = generateToken(testUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(testUser);

      const response = await request(app)
        .delete(`/api/v1/users/${testAdmin.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });
});
