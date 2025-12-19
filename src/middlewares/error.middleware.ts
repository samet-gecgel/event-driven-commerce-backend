import type { Request, Response, NextFunction } from 'express';
import { AppError, ValidationError } from '../shared/errors/index.js';
import { logger } from '../shared/logger/index.js';

interface ErrorResponseBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; messages: string[] }>;
  };
}

function formatErrorResponse(
  code: string,
  message: string,
  errors?: Record<string, string[]>
): ErrorResponseBody {
  const response: ErrorResponseBody = {
    success: false,
    error: {
      code,
      message,
    },
  };

  if (errors && Object.keys(errors).length > 0) {
    response.error.details = Object.entries(errors).map(([field, messages]) => ({
      field,
      messages,
    }));
  }

  return response;
}

export function errorMiddleware(
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.headers['x-request-id'] as string | undefined;

  if (error instanceof ValidationError) {
    logger.warn({
      msg: 'Validation error',
      requestId,
      path: req.path,
      method: req.method,
      errors: error.errors,
    });

    res.status(error.statusCode).json(
      formatErrorResponse(error.code, error.message, error.errors)
    );
    return;
  }

  if (error instanceof AppError) {
    logger.warn({
      msg: error.message,
      requestId,
      path: req.path,
      method: req.method,
      code: error.code,
      statusCode: error.statusCode,
    });

    res.status(error.statusCode).json(
      formatErrorResponse(error.code, error.message)
    );
    return;
  }

  // Unexpected errors
  logger.error({
    msg: 'Unexpected error',
    requestId,
    path: req.path,
    method: req.method,
    error: error.message,
    stack: error.stack,
  });

  res.status(500).json(
    formatErrorResponse('INTERNAL_ERROR', 'An unexpected error occurred')
  );
}
