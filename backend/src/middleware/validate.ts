/**
 * Zod validation middleware.
 *
 * Validated output replaces `req.body` / `req.query` / `req.params`, so a
 * controller can only ever read the *parsed* values (unknown keys are stripped,
 * coercions are applied, defaults are filled).
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';

function run(schema: ZodTypeAny, value: unknown) {
  return schema.parse(value ?? {});
}

export const validateBody =
  (schema: ZodTypeAny): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = run(schema, req.body);
      next();
    } catch (error) {
      next(error instanceof ZodError ? error : error);
    }
  };

export const validateQuery =
  (schema: ZodTypeAny): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      // Express 4 makes req.query a getter in newer typings; assign defensively.
      const parsed = run(schema, req.query);
      Object.defineProperty(req, 'validatedQuery', { value: parsed, configurable: true });
      req.query = parsed as Request['query'];
      next();
    } catch (error) {
      next(error instanceof ZodError ? error : error);
    }
  };

export const validateParams =
  (schema: ZodTypeAny): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.params = run(schema, req.params) as Request['params'];
      next();
    } catch (error) {
      next(error instanceof ZodError ? error : error);
    }
  };
