import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/index.js';
import { env } from '../../config/env.js';
import { logger } from '../../shared/logger/index.js';
import {
  ConflictError,
  UnauthorizedError,
  InternalError,
} from '../../shared/errors/index.js';
import type {
  RegisterInput,
  LoginInput,
  AuthResponse,
  AuthTokens,
  JwtPayload,
  AuthUser,
} from './auth.types.js';

function generateTokens(payload: JwtPayload): AuthTokens {
  const accessToken = jwt.sign(
    payload,
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions
  );

  const refreshToken = jwt.sign(
    payload,
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as jwt.SignOptions
  );

  return { accessToken, refreshToken };
}

function formatUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'USER';
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
  };
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  try {
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw new ConflictError('EMAIL_EXISTS', 'Email already registered');
    }

    const hashedPassword = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        email: input.email,
        password: hashedPassword,
        firstName: input.firstName,
        lastName: input.lastName,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    const jwtPayload: JwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const tokens = generateTokens(jwtPayload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: tokens.refreshToken },
    });

    logger.info({ msg: 'User registered', userId: user.id, email: user.email });

    return {
      user: formatUser(user),
      tokens,
    };
  } catch (error) {
    if (error instanceof ConflictError) {
      throw error;
    }

    logger.error({ msg: 'Registration failed', error, email: input.email });
    throw new InternalError('REGISTRATION_FAILED', 'Failed to register user');
  }
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  try {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        email: true,
        password: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('ACCOUNT_DISABLED', 'Account is disabled');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const jwtPayload: JwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const tokens = generateTokens(jwtPayload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: tokens.refreshToken },
    });

    logger.info({ msg: 'User logged in', userId: user.id });

    return {
      user: formatUser(user),
      tokens,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    logger.error({ msg: 'Login failed', error, email: input.email });
    throw new InternalError('LOGIN_FAILED', 'Failed to login');
  }
}

export async function refreshTokens(refreshToken: string): Promise<AuthTokens> {
  try {
    const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as JwtPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        refreshToken: true,
        isActive: true,
      },
    });

    if (!user || user.refreshToken !== refreshToken) {
      throw new UnauthorizedError('INVALID_TOKEN', 'Invalid refresh token');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('ACCOUNT_DISABLED', 'Account is disabled');
    }

    const jwtPayload: JwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const tokens = generateTokens(jwtPayload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: tokens.refreshToken },
    });

    logger.info({ msg: 'Tokens refreshed', userId: user.id });

    return tokens;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    if (error instanceof jwt.JsonWebTokenError) {
      throw new UnauthorizedError('INVALID_TOKEN', 'Invalid refresh token');
    }

    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError('TOKEN_EXPIRED', 'Refresh token expired');
    }

    logger.error({ msg: 'Token refresh failed', error });
    throw new InternalError('TOKEN_REFRESH_FAILED', 'Failed to refresh tokens');
  }
}

export async function logout(userId: string): Promise<void> {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });

    logger.info({ msg: 'User logged out', userId });
  } catch (error) {
    logger.error({ msg: 'Logout failed', error, userId });
    throw new InternalError('LOGOUT_FAILED', 'Failed to logout');
  }
}
