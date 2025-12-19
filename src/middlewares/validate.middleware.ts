import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../shared/errors/index.js';

type ValidationTarget = 'body' | 'query' | 'params';

export function validate(schema: ZodSchema, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const data = req[target];
      const parsed = schema.parse(data);
      req[target] = parsed;
      next();
    } catch (error) {
      const zodError = error as ZodError;
      const errors: Record<string, string[]> = {};

      zodError.errors.forEach((err) => {
        const path = err.path.join('.') || 'value';
        if (!errors[path]) {
          errors[path] = [];
        }
        errors[path].push(err.message);
      });

      // Create readable message from all errors
      const allMessages = zodError.errors.map((err) => {
        const field = err.path.join('.') || 'value';
        return `${field}: ${err.message}`;
      });
      const message = allMessages.join('; ');

      next(new ValidationError(message, errors));
    }
  };
}
