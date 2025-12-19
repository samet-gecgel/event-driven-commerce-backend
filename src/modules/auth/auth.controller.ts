import type { Request, Response, NextFunction, RequestHandler } from 'express';
import * as authService from './auth.service.js';
import { successResponse } from '../../shared/response/index.js';
import { HTTP_STATUS } from '../../shared/constants/index.js';
import { logger } from '../../shared/logger/index.js';
import type { RegisterDto, LoginDto, RefreshTokenDto } from './auth.validation.js';
import type { AuthenticatedRequest } from '../../middlewares/auth.middleware.js';

export const register: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as RegisterDto;
    logger.info({ msg: 'Register request received', email: body.email });

    const result = await authService.register(body);

    logger.info({ msg: 'Register successful', userId: result.user.id, email: result.user.email });
    res.status(HTTP_STATUS.CREATED).json(successResponse(result));
  } catch (error) {
    logger.warn({ msg: 'Register failed', email: (req.body as RegisterDto).email, error });
    next(error);
  }
};

export const login: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as LoginDto;
    logger.info({ msg: 'Login request received', email: body.email });

    const result = await authService.login(body);

    logger.info({ msg: 'Login successful', userId: result.user.id });
    res.status(HTTP_STATUS.OK).json(successResponse(result));
  } catch (error) {
    logger.warn({ msg: 'Login failed', email: (req.body as LoginDto).email, error });
    next(error);
  }
};

export const refreshToken: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as RefreshTokenDto;
    logger.debug({ msg: 'Token refresh request received' });

    const tokens = await authService.refreshTokens(body.refreshToken);

    logger.debug({ msg: 'Token refresh successful' });
    res.status(HTTP_STATUS.OK).json(successResponse(tokens));
  } catch (error) {
    logger.warn({ msg: 'Token refresh failed', error });
    next(error);
  }
};

export const logout: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    logger.info({ msg: 'Logout request received', userId: authReq.user.userId });

    await authService.logout(authReq.user.userId);

    logger.info({ msg: 'Logout successful', userId: authReq.user.userId });
    res.status(HTTP_STATUS.OK).json(successResponse({ message: 'Logged out successfully' }));
  } catch (error) {
    const authReq = req as AuthenticatedRequest;
    logger.warn({ msg: 'Logout failed', userId: authReq.user?.userId, error });
    next(error);
  }
};

export const me: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    res.status(HTTP_STATUS.OK).json(successResponse(authReq.user));
  } catch (error) {
    next(error);
  }
};
