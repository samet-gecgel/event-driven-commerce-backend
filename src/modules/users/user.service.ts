import bcrypt from 'bcrypt';
import { prisma } from '../../config/index.js';
import { env } from '../../config/env.js';
import { logger } from '../../shared/logger/index.js';
import {
  NotFoundError,
  BadRequestError,
  InternalError,
} from '../../shared/errors/index.js';
import type {
  UserResponse,
  UpdateProfileInput,
  UpdateUserInput,
  ChangePasswordInput,
  UserListQuery,
} from './user.types.js';

const userSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function getProfile(userId: string): Promise<UserResponse> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: userSelect,
    });

    if (!user) {
      throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    }

    return user;
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }

    logger.error({ msg: 'Failed to get profile', error, userId });
    throw new InternalError('GET_PROFILE_FAILED', 'Failed to get profile');
  }
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<UserResponse> {
  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: input,
      select: userSelect,
    });

    logger.info({ msg: 'Profile updated', userId });

    return user;
  } catch (error) {
    logger.error({ msg: 'Failed to update profile', error, userId });
    throw new InternalError('UPDATE_PROFILE_FAILED', 'Failed to update profile');
  }
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });

    if (!user) {
      throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    }

    const isPasswordValid = await bcrypt.compare(input.currentPassword, user.password);

    if (!isPasswordValid) {
      throw new BadRequestError('INVALID_PASSWORD', 'Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(input.newPassword, env.BCRYPT_SALT_ROUNDS);

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    logger.info({ msg: 'Password changed', userId });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof BadRequestError) {
      throw error;
    }

    logger.error({ msg: 'Failed to change password', error, userId });
    throw new InternalError('CHANGE_PASSWORD_FAILED', 'Failed to change password');
  }
}

// Admin functions

export async function listUsers(
  query: UserListQuery
): Promise<{ users: UserResponse[]; total: number }> {
  try {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: {
      role?: 'ADMIN' | 'USER';
      isActive?: boolean;
      OR?: Array<{
        email?: { contains: string; mode: 'insensitive' };
        firstName?: { contains: string; mode: 'insensitive' };
        lastName?: { contains: string; mode: 'insensitive' };
      }>;
    } = {};

    if (query.role !== undefined) {
      where.role = query.role;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search) {
      where.OR = [
        { email: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: userSelect,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    return { users, total };
  } catch (error) {
    logger.error({ msg: 'Failed to list users', error });
    throw new InternalError('LIST_USERS_FAILED', 'Failed to list users');
  }
}

export async function getUserById(id: string): Promise<UserResponse> {
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });

    if (!user) {
      throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    }

    return user;
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }

    logger.error({ msg: 'Failed to get user', error, id });
    throw new InternalError('GET_USER_FAILED', 'Failed to get user');
  }
}

export async function updateUser(
  id: string,
  input: UpdateUserInput
): Promise<UserResponse> {
  try {
    const exists = await prisma.user.findUnique({ where: { id } });

    if (!exists) {
      throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    }

    const user = await prisma.user.update({
      where: { id },
      data: input,
      select: userSelect,
    });

    logger.info({ msg: 'User updated', id, updates: Object.keys(input) });

    return user;
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }

    logger.error({ msg: 'Failed to update user', error, id });
    throw new InternalError('UPDATE_USER_FAILED', 'Failed to update user');
  }
}

export async function deleteUser(id: string): Promise<void> {
  try {
    const exists = await prisma.user.findUnique({ where: { id } });

    if (!exists) {
      throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    }

    await prisma.user.delete({ where: { id } });

    logger.info({ msg: 'User deleted', id });
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }

    logger.error({ msg: 'Failed to delete user', error, id });
    throw new InternalError('DELETE_USER_FAILED', 'Failed to delete user');
  }
}
