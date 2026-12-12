import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { config } from '../config/env';

const body = {
  success: false,
  code: 'RATE_LIMITED',
  message: 'Too many requests. Please wait a moment and try again.',
};

const base = {
  windowMs: config.rateLimit.windowMs,
  standardHeaders: true as const,
  legacyHeaders: false as const,
  message: body,
  skip: () => config.isTest,
};

/** Broad limiter for the whole API surface. */
export const apiLimiter = rateLimit({ ...base, limit: config.rateLimit.max });

/** Stricter limiter for credential endpoints (brute-force protection). */
export const authLimiter = rateLimit({
  ...base,
  limit: config.rateLimit.authMax,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please wait and try again.',
  },
});

/**
 * Cost-sensitive limiter for AI endpoints, keyed per user when authenticated so
 * one account cannot exhaust the shared quota.
 */
export const aiLimiter = rateLimit({
  ...base,
  limit: config.rateLimit.aiMax,
  keyGenerator: (req: Request) => req.user?.id ?? req.ip ?? 'anonymous',
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'You have reached the AI request limit for now. Please try again later.',
  },
});

/** Upload limiter — image processing is expensive. */
export const uploadLimiter = rateLimit({
  ...base,
  limit: 40,
  keyGenerator: (req: Request) => req.user?.id ?? req.ip ?? 'anonymous',
});
