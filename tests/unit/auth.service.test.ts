import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../../src/config/index.js';
import * as authService from '../../src/modules/auth/auth.service.js';

vi.mock('../../src/config/index.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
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

describe('Auth Service', () => {
  const mockUser = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    email: 'test@example.com',
    password: '$2b$10$hashedpassword',
    firstName: 'Test',
    lastName: 'User',
    role: 'USER' as const,
    isActive: true,
    refreshToken: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('register', () => {
    const registerInput = {
      email: 'newuser@example.com',
      password: 'Password123!',
      firstName: 'New',
      lastName: 'User',
    };

    it('should register a new user successfully', async () => {
      const createdUser = {
        id: '550e8400-e29b-41d4-a716-446655440002',
        email: registerInput.email,
        firstName: registerInput.firstName,
        lastName: registerInput.lastName,
        role: 'USER' as const,
      };

      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
      vi.mocked(bcrypt.hash).mockResolvedValue('$2b$10$hashedpassword' as never);
      vi.mocked(prisma.user.create).mockResolvedValue(createdUser as any);
      vi.mocked(prisma.user.update).mockResolvedValue({ ...createdUser, refreshToken: 'token' } as any);

      const result = await authService.register(registerInput);

      expect(result.user.email).toBe(registerInput.email);
      expect(result.user.firstName).toBe(registerInput.firstName);
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: registerInput.email },
      });
      expect(bcrypt.hash).toHaveBeenCalled();
      expect(prisma.user.create).toHaveBeenCalled();
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
      vi.mocked(bcrypt.hash).mockResolvedValue('$2b$10$hashedpassword' as never);
      vi.mocked(prisma.user.create).mockRejectedValue(new Error('DB Error'));

      await expect(authService.register(registerInput)).rejects.toMatchObject({
        code: 'REGISTRATION_FAILED',
      });
    });
  });

  describe('login', () => {
    const loginInput = {
      email: 'test@example.com',
      password: 'Password123!',
    };

    it('should login successfully with valid credentials', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      vi.mocked(prisma.user.update).mockResolvedValue({ ...mockUser, refreshToken: 'token' } as any);

      const result = await authService.login(loginInput);

      expect(result.user.email).toBe(mockUser.email);
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.findUnique).mockRejectedValue(new Error('DB Error'));

      await expect(authService.login(loginInput)).rejects.toMatchObject({
        code: 'LOGIN_FAILED',
      });
    });
  });

  describe('refreshTokens', () => {
    const validRefreshToken = jwt.sign(
      { userId: mockUser.id, email: mockUser.email, role: mockUser.role },
      process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-key-for-testing-min-32-chars',
      { expiresIn: '7d' }
    );

    it('should refresh tokens successfully', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        ...mockUser,
        refreshToken: validRefreshToken,
      } as any);
      vi.mocked(prisma.user.update).mockResolvedValue({ ...mockUser, refreshToken: 'newtoken' } as any);

      const result = await authService.refreshTokens(validRefreshToken);

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
    });

    it('should throw error for invalid token', async () => {
      await expect(authService.refreshTokens('invalid-token')).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
      });
    });
  });

  describe('logout', () => {
    it('should logout successfully', async () => {
      vi.mocked(prisma.user.update).mockResolvedValue({ ...mockUser, refreshToken: null } as any);

      await expect(authService.logout(mockUser.id)).resolves.toBeUndefined();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: { refreshToken: null },
      });
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.user.update).mockRejectedValue(new Error('DB Error'));

      await expect(authService.logout(mockUser.id)).rejects.toMatchObject({
        code: 'LOGOUT_FAILED',
      });
    });
  });
});