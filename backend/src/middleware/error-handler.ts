import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { AppError, type ErrorCode } from '../utils/errors';

interface ErrorBody {
  success: false;
  message: string;
  code: ErrorCode;
  details?: unknown;
}

function send(res: Response, status: number, body: ErrorBody) {
  return res.status(status).json(body);
}

export function notFoundHandler(req: Request, res: Response) {
  return send(res, 404, {
    success: false,
    code: 'NOT_FOUND',
    message: `No API route matches ${req.method} ${req.originalUrl}.`,
  });
}

/**
 * Centralised error handling. Every response body is sanitised: stack traces,
 * Prisma internals and upstream error text never reach the client in
 * production.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error({ err: error, path: req.originalUrl, code: error.code }, 'application error');
    } else {
      logger.warn(
        { path: req.originalUrl, code: error.code, message: error.message },
        'request rejected',
      );
    }
    send(res, error.statusCode, {
      success: false,
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }

  if (error instanceof ZodError) {
    send(res, 400, {
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Some fields need attention.',
      details: error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      })),
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      send(res, 409, {
        success: false,
        code: 'CONFLICT',
        message: 'That record already exists.',
      });
      return;
    }
    if (error.code === 'P2025') {
      send(res, 404, { success: false, code: 'NOT_FOUND', message: 'We could not find that record.' });
      return;
    }
    if (error.code === 'P2003') {
      send(res, 409, {
        success: false,
        code: 'CONFLICT',
        message: 'That action conflicts with related records.',
      });
      return;
    }
    logger.error({ err: error, path: req.originalUrl }, 'prisma error');
    send(res, 500, {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'The database could not complete that request.',
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    logger.error({ err: error }, 'database unavailable');
    send(res, 503, {
      success: false,
      code: 'DATABASE_ERROR',
      message: 'The database is unavailable right now. Please try again shortly.',
    });
    return;
  }

  const message = error instanceof Error ? error.message : 'Unexpected error';

  // multer / body-parser style errors
  if (typeof message === 'string' && message.includes('File too large')) {
    send(res, 413, {
      success: false,
      code: 'PAYLOAD_TOO_LARGE',
      message: `That file is too large. Please choose an image under ${Math.round(config.uploads.maxBytes / (1024 * 1024))} MB.`,
    });
    return;
  }
  if (message === 'Unsupported image type') {
    send(res, 415, {
      success: false,
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: 'Only JPG, PNG, WebP or AVIF images are supported.',
    });
    return;
  }

  logger.error({ err: error, path: req.originalUrl }, 'unhandled error');

  send(res, 500, {
    success: false,
    code: 'INTERNAL_ERROR',
    message: config.isProduction
      ? 'Something went wrong on our side. Please try again.'
      : `Something went wrong: ${message}`,
  });
}
