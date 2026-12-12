/**
 * Consistent response envelope + async error plumbing.
 *
 * Success: { success: true, data, message? }
 * Failure: { success: false, message, code, details? }
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from './errors';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function ok<T>(res: Response, data: T, message?: string, status = 200) {
  return res.status(status).json({ success: true, data, ...(message ? { message } : {}) });
}

export function created<T>(res: Response, data: T, message?: string) {
  return ok(res, data, message, 201);
}

export interface PaginatedPayload<T> {
  items: T[];
  pagination: PaginationMeta;
}

export function okPaginated<T>(res: Response, payload: PaginatedPayload<T>, message?: string) {
  return ok(res, payload, message);
}

/** Wraps an async route handler so rejected promises reach the error middleware. */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

export function parsePagination(query: Record<string, unknown>, defaults = { page: 1, pageSize: 12 }) {
  const page = Math.max(1, Number(query.page) || defaults.page);
  const rawPageSize = Number(query.pageSize) || defaults.pageSize;
  const pageSize = Math.min(52, Math.max(1, rawPageSize));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function buildPaginationMeta(total: number, page: number, pageSize: number): PaginationMeta {
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}

/** Converts a comma list (`?category=Tops,Shirts`) into an array of values. */
export function csv(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export const isAppError = (error: unknown): error is AppError => error instanceof AppError;
