import { describe, it, expect } from 'vitest';
import {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ValidationError,
  InternalError,
} from '../../src/shared/errors/index.js';
import {
  successResponse,
  errorResponse,
  paginatedResponse,
} from '../../src/shared/response/index.js';

describe('Utility Functions', () => {
  describe('AppError', () => {
    it('should create a basic error', () => {
      const err = new AppError('TEST_ERROR', 'Test error', 500);
      expect(err.message).toBe('Test error');
      expect(err.statusCode).toBe(500);
      expect(err.code).toBe('TEST_ERROR');
      expect(err.isOperational).toBe(true);
    });

    it('should create BadRequestError', () => {
      const err = new BadRequestError('BAD_REQUEST', 'Bad request');
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('BAD_REQUEST');
      expect(err.message).toBe('Bad request');
    });

    it('should create UnauthorizedError', () => {
      const err = new UnauthorizedError();
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('UNAUTHORIZED');
    });

    it('should create UnauthorizedError with custom message', () => {
      const err = new UnauthorizedError('INVALID_TOKEN', 'Token expired');
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('INVALID_TOKEN');
      expect(err.message).toBe('Token expired');
    });

    it('should create ForbiddenError', () => {
      const err = new ForbiddenError();
      expect(err.statusCode).toBe(403);
      expect(err.code).toBe('FORBIDDEN');
    });

    it('should create ForbiddenError with custom message', () => {
      const err = new ForbiddenError('ACCESS_DENIED', 'Admin only');
      expect(err.statusCode).toBe(403);
      expect(err.code).toBe('ACCESS_DENIED');
      expect(err.message).toBe('Admin only');
    });

    it('should create NotFoundError', () => {
      const err = new NotFoundError('NOT_FOUND', 'Resource not found');
      expect(err.statusCode).toBe(404);
      expect(err.code).toBe('NOT_FOUND');
      expect(err.message).toBe('Resource not found');
    });

    it('should create ConflictError', () => {
      const err = new ConflictError('CONFLICT', 'Resource already exists');
      expect(err.statusCode).toBe(409);
      expect(err.code).toBe('CONFLICT');
      expect(err.message).toBe('Resource already exists');
    });

    it('should create ValidationError', () => {
      const errors = { email: ['Invalid email format'] };
      const err = new ValidationError('Validation failed', errors);
      expect(err.statusCode).toBe(422);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.errors).toEqual(errors);
    });

    it('should create ValidationError with defaults', () => {
      const err = new ValidationError();
      expect(err.statusCode).toBe(422);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.message).toBe('Validation failed');
      expect(err.errors).toEqual({});
    });

    it('should create InternalError', () => {
      const err = new InternalError();
      expect(err.statusCode).toBe(500);
      expect(err.code).toBe('INTERNAL_ERROR');
      expect(err.isOperational).toBe(false);
    });

    it('should create InternalError with custom message', () => {
      const err = new InternalError('DB_ERROR', 'Database connection failed');
      expect(err.statusCode).toBe(500);
      expect(err.code).toBe('DB_ERROR');
      expect(err.message).toBe('Database connection failed');
    });
  });

  describe('Response Helpers', () => {
    describe('successResponse', () => {
      it('should create success response', () => {
        const result = successResponse({ id: 1, name: 'Test' });
        expect(result.success).toBe(true);
        expect(result.data).toEqual({ id: 1, name: 'Test' });
      });

      it('should handle null data', () => {
        const result = successResponse(null);
        expect(result.success).toBe(true);
        expect(result.data).toBeNull();
      });

      it('should include meta if provided', () => {
        const result = successResponse({ id: 1 }, { page: 1, limit: 10 });
        expect(result.success).toBe(true);
        expect(result.meta).toEqual({ page: 1, limit: 10 });
      });
    });

    describe('errorResponse', () => {
      it('should create error response', () => {
        const result = errorResponse('GENERIC_ERROR', 'Something went wrong');
        expect(result.success).toBe(false);
        expect(result.error.message).toBe('Something went wrong');
        expect(result.error.code).toBe('GENERIC_ERROR');
      });

      it('should include errors if provided', () => {
        const errors = { email: ['Invalid email'] };
        const result = errorResponse('VALIDATION_ERROR', 'Validation error', errors);
        expect(result.error.errors).toEqual(errors);
      });
    });

    describe('paginatedResponse', () => {
      it('should create paginated response', () => {
        const data = [{ id: 1 }, { id: 2 }];
        const result = paginatedResponse(data, 1, 10, 50);

        expect(result.success).toBe(true);
        expect(result.data).toEqual(data);
        expect(result.meta?.total).toBe(50);
        expect(result.meta?.page).toBe(1);
        expect(result.meta?.limit).toBe(10);
        expect(result.meta?.totalPages).toBe(5);
      });

      it('should calculate total pages correctly', () => {
        const result = paginatedResponse([], 1, 10, 25);
        expect(result.meta?.totalPages).toBe(3);
      });

      it('should handle zero total', () => {
        const result = paginatedResponse([], 1, 10, 0);
        expect(result.meta?.totalPages).toBe(0);
      });
    });
  });
});
