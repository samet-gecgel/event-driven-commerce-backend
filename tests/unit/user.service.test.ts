import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcrypt';
import { prisma } from '../../src/config/index.js';
import * as userService from '../../src/modules/users/user.service.js';

vi.mock('../../src/config/index.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
  },
}));

vi.mock('bcrypt', () => ({
  default: {
    hash: vi.fn(),
    compare: vi.fn(),
  },
}));

vi.mock('../../src/shared/logger/index.js', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

describe('User Service', () => {
  const mockUser = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    email: 'test@example.com',
    password: '$2b$10$hashedpassword',
    firstName: 'Test',
    lastName: 'User',
    role: 'USER' as const,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getProfile', () => {
    it('should get user profile successfully', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);

      const result = await userService.getProfile(mockUser.id);

      expect(result.id).toBe(mockUser.id);
      expect(result.email).toBe(mockUser.email);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        select: expect.any(Object),
      });
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findUnique).mockRejectedValue(new Error('DB Error'));

      await expect(userService.getProfile(mockUser.id)).rejects.toMatchObject({
        code: 'GET_PROFILE_FAILED',
      });
    });
  });

  describe('updateProfile', () => {
    const updateInput = {
      firstName: 'Updated',
      lastName: 'Name',
    };

    it('should update profile successfully', async () => {
      vi.mocked(prisma.user.update).mockResolvedValue({
        ...mockUser,
        ...updateInput,
      } as any);

      const result = await userService.updateProfile(mockUser.id, updateInput);

      expect(result.firstName).toBe(updateInput.firstName);
      expect(result.lastName).toBe(updateInput.lastName);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: updateInput,
        select: expect.any(Object),
      });
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.update).mockRejectedValue(new Error('DB Error'));

      await expect(userService.updateProfile(mockUser.id, updateInput)).rejects.toMatchObject({
        code: 'UPDATE_PROFILE_FAILED',
      });
    });
  });

  describe('changePassword', () => {
    const changePasswordInput = {
      currentPassword: 'OldPassword123!',
      newPassword: 'NewPassword123!',
    };

    it('should change password successfully', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ password: mockUser.password } as any);
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      vi.mocked(bcrypt.hash).mockResolvedValue('$2b$10$newhash' as never);
      vi.mocked(prisma.user.update).mockResolvedValue(mockUser as any);

      await expect(userService.changePassword(mockUser.id, changePasswordInput)).resolves.toBeUndefined();
      expect(bcrypt.compare).toHaveBeenCalledWith(changePasswordInput.currentPassword, mockUser.password);
      expect(bcrypt.hash).toHaveBeenCalledWith(changePasswordInput.newPassword, expect.any(Number));
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ password: mockUser.password } as any);
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      vi.mocked(bcrypt.hash).mockResolvedValue('$2b$10$newhash' as never);
      vi.mocked(prisma.user.update).mockRejectedValue(new Error('DB Error'));

      await expect(userService.changePassword(mockUser.id, changePasswordInput)).rejects.toMatchObject({
        code: 'CHANGE_PASSWORD_FAILED',
      });
    });
  });

  describe('listUsers', () => {
    it('should list users with pagination', async () => {
      vi.mocked(prisma.user.findMany).mockResolvedValue([mockUser] as any);
      vi.mocked(prisma.user.count).mockResolvedValue(1);

      const result = await userService.listUsers({ page: 1, limit: 10 });

      expect(result.users).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 10,
        })
      );
    });

    it('should filter by role', async () => {
      vi.mocked(prisma.user.findMany).mockResolvedValue([]);
      vi.mocked(prisma.user.count).mockResolvedValue(0);

      await userService.listUsers({ role: 'ADMIN' });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ role: 'ADMIN' }),
        })
      );
    });

    it('should filter by isActive', async () => {
      vi.mocked(prisma.user.findMany).mockResolvedValue([]);
      vi.mocked(prisma.user.count).mockResolvedValue(0);

      await userService.listUsers({ isActive: true });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ isActive: true }),
        })
      );
    });

    it('should search by email, firstName, or lastName', async () => {
      vi.mocked(prisma.user.findMany).mockResolvedValue([]);
      vi.mocked(prisma.user.count).mockResolvedValue(0);

      await userService.listUsers({ search: 'test' });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ email: { contains: 'test', mode: 'insensitive' } }),
            ]),
          }),
        })
      );
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findMany).mockRejectedValue(new Error('DB Error'));

      await expect(userService.listUsers({})).rejects.toMatchObject({
        code: 'LIST_USERS_FAILED',
      });
    });
  });

  describe('getUserById', () => {
    it('should get user by ID successfully', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);

      const result = await userService.getUserById(mockUser.id);

      expect(result.id).toBe(mockUser.id);
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findUnique).mockRejectedValue(new Error('DB Error'));

      await expect(userService.getUserById(mockUser.id)).rejects.toMatchObject({
        code: 'GET_USER_FAILED',
      });
    });
  });

  describe('updateUser', () => {
    const updateInput = {
      firstName: 'Admin',
      isActive: false,
    };

    it('should update user successfully', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);
      vi.mocked(prisma.user.update).mockResolvedValue({
        ...mockUser,
        ...updateInput,
      } as any);

      const result = await userService.updateUser(mockUser.id, updateInput);

      expect(result.firstName).toBe(updateInput.firstName);
      expect(result.isActive).toBe(updateInput.isActive);
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);
      vi.mocked(prisma.user.update).mockRejectedValue(new Error('DB Error'));

      await expect(userService.updateUser(mockUser.id, updateInput)).rejects.toMatchObject({
        code: 'UPDATE_USER_FAILED',
      });
    });
  });

  describe('deleteUser', () => {
    it('should delete user successfully', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);
      vi.mocked(prisma.user.delete).mockResolvedValue(mockUser as any);

      await expect(userService.deleteUser(mockUser.id)).resolves.toBeUndefined();
      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: mockUser.id } });
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);
      vi.mocked(prisma.user.delete).mockRejectedValue(new Error('DB Error'));

      await expect(userService.deleteUser(mockUser.id)).rejects.toMatchObject({
        code: 'DELETE_USER_FAILED',
      });
    });
  });
});