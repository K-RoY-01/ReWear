/**
 * Authentication middleware.
 *
 * The identity of the current user always comes from the server-side session —
 * never from a body/query/header the client controls.
 */
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env';
import { resolveSession } from '../services/token.service';
import { forbidden, unauthorized, type AppError } from '../utils/errors';

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length).trim();
  const cookieToken = req.cookies?.[config.auth.cookieName];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) return cookieToken;
  return null;
}

/** Attaches `req.user` when a valid session exists; never rejects. */
export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const session = await resolveSession(token);
    if (session) {
      req.user = session.user;
      req.sessionId = session.sessionId;
    }
  } catch {
    /* an unreadable session means "anonymous", not a 500 */
  }
  return next();
}

/** Requires an authenticated user. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  return next();
}

/**
 * Ownership guard used by controllers: returns a 403 error when the record does
 * not belong to the authenticated user, otherwise `null`.
 */
export function ownershipError(
  actualOwnerId: string | null | undefined,
  userId: string | undefined,
): AppError | null {
  if (!userId) return unauthorized();
  if (actualOwnerId !== userId) return forbidden();
  return null;
}
