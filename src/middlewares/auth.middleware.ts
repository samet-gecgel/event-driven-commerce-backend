import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UnauthorizedError, ForbiddenError } from '../shared/errors/index.js';
import type { JwtPayload } from '../modules/auth/auth.types.js';
import type { UserRole } from '@prisma/client';

export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}

export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedError('NO_TOKEN', 'Access token is required');
    }

    const token = authHeader.slice(7);

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    (req as AuthenticatedRequest).user = decoded;

    next();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      next(error);
      return;
    }

    if (error instanceof jwt.JsonWebTokenError) {
      next(new UnauthorizedError('INVALID_TOKEN', 'Invalid access token'));
      return;
    }

    if (error instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('TOKEN_EXPIRED', 'Access token expired'));
      return;
    }

    next(error);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      next(new UnauthorizedError('NO_USER', 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(authReq.user.role)) {
      next(new ForbiddenError('INSUFFICIENT_PERMISSIONS', 'Insufficient permissions'));
      return;
    }

    next();
  };
}
