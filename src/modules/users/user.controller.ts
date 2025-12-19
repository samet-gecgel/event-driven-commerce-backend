import type { Request, Response, NextFunction, RequestHandler } from 'express';
import * as userService from './user.service.js';
import { successResponse, paginatedResponse } from '../../shared/response/index.js';
import { HTTP_STATUS } from '../../shared/constants/index.js';
import { logger } from '../../shared/logger/index.js';
import type { AuthenticatedRequest } from '../../middlewares/auth.middleware.js';
import type {
  UpdateProfileDto,
  ChangePasswordDto,
  UpdateUserDto,
  UserListQueryDto,
} from './user.validation.js';

// User endpoints

export const getProfile: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const user = await userService.getProfile(authReq.user.userId);
    res.status(HTTP_STATUS.OK).json(successResponse(user));
  } catch (error) {
    const authReq = req as AuthenticatedRequest;
    logger.warn({ msg: 'Get profile failed', userId: authReq.user?.userId, error });
    next(error);
  }
};

export const updateProfile: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const body = req.body as UpdateProfileDto;
    logger.info({ msg: 'Update profile request', userId: authReq.user.userId, updates: Object.keys(body) });

    const user = await userService.updateProfile(authReq.user.userId, body);

    logger.info({ msg: 'Profile updated successfully', userId: authReq.user.userId });
    res.status(HTTP_STATUS.OK).json(successResponse(user));
  } catch (error) {
    const authReq = req as AuthenticatedRequest;
    logger.warn({ msg: 'Update profile failed', userId: authReq.user?.userId, error });
    next(error);
  }
};

export const changePassword: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    logger.info({ msg: 'Change password request', userId: authReq.user.userId });

    await userService.changePassword(authReq.user.userId, req.body as ChangePasswordDto);

    logger.info({ msg: 'Password changed successfully', userId: authReq.user.userId });
    res.status(HTTP_STATUS.OK).json(successResponse({ message: 'Password changed successfully' }));
  } catch (error) {
    const authReq = req as AuthenticatedRequest;
    logger.warn({ msg: 'Change password failed', userId: authReq.user?.userId, error });
    next(error);
  }
};

// Admin endpoints

export const listUsers: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = req.query as unknown as UserListQueryDto;
    const { users, total } = await userService.listUsers(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    res.status(HTTP_STATUS.OK).json(paginatedResponse(users, page, limit, total));
  } catch (error) {
    logger.warn({ msg: 'List users failed', error });
    next(error);
  }
};

export const getUserById: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.params.id as string;
    const user = await userService.getUserById(userId);
    res.status(HTTP_STATUS.OK).json(successResponse(user));
  } catch (error) {
    logger.warn({ msg: 'Get user by id failed', userId: req.params.id, error });
    next(error);
  }
};

export const updateUser: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.params.id as string;
    const body = req.body as UpdateUserDto;
    logger.info({ msg: 'Update user request', userId, updates: Object.keys(body) });

    const user = await userService.updateUser(userId, body);

    logger.info({ msg: 'User updated successfully', userId });
    res.status(HTTP_STATUS.OK).json(successResponse(user));
  } catch (error) {
    logger.warn({ msg: 'Update user failed', userId: req.params.id, error });
    next(error);
  }
};

export const deleteUser: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.params.id as string;
    logger.info({ msg: 'Delete user request', userId });

    await userService.deleteUser(userId);

    logger.info({ msg: 'User deleted successfully', userId });
    res.status(HTTP_STATUS.NO_CONTENT).send();
  } catch (error) {
    logger.warn({ msg: 'Delete user failed', userId: req.params.id, error });
    next(error);
  }
};
