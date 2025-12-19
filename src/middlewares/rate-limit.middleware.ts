import rateLimit from 'express-rate-limit';
import { env } from '../config/index.js';

// General API rate limiter
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 100 : 1000, // 100 requests per 15 min in production
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests, please try again later.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (_req) => env.NODE_ENV === 'test',
});

// Strict rate limiter for auth endpoints
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 10 : 100, // 10 attempts per 15 min in production
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many authentication attempts, please try again later.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (_req) => env.NODE_ENV === 'test',
});

// Very strict rate limiter for password reset / sensitive operations
export const strictLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: env.NODE_ENV === 'production' ? 5 : 50, // 5 attempts per hour in production
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many attempts, please try again later.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (_req) => env.NODE_ENV === 'test',
});

// Create order rate limiter
export const orderLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'production' ? 10 : 100, // 10 orders per minute in production
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many orders, please try again later.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (_req) => env.NODE_ENV === 'test',
});
