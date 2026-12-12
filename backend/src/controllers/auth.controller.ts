import type { Request, Response } from 'express';
import { config } from '../config/env';
import { prisma } from '../config/prisma';
import * as authService from '../services/auth.service';
import { createPasswordResetToken, consumePasswordResetToken } from '../services/token.service';
import { hashPassword } from '../services/password.service';
import { serializeUser } from '../utils/serializers';
import { badRequest, notFound, unauthorized } from '../utils/errors';
import { ok, created } from '../utils/http';

const sessionContext = (req: Request) => ({
  userAgent: req.get('user-agent') ?? undefined,
  ipAddress: req.ip,
});

function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(config.auth.cookieName, token, {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    expires: expiresAt,
    path: '/',
  });
}

/**
 * The token is returned in the body only for the `bearer` transport. In cookie
 * mode it is set as an httpOnly cookie and never exposed to JavaScript.
 */
function authPayload(result: authService.AuthResult) {
  const { token, sessionId: _sessionId, expiresAt: _expiresAt, ...rest } = result;
  return {
    ...rest,
    session: {
      userId: result.user.id,
      mode: 'api' as const,
      startedAt: new Date().toISOString(),
    },
    ...(config.auth.transport === 'bearer' ? { token } : {}),
  };
}

export async function register(req: Request, res: Response) {
  const result = await authService.registerUser(req.body, sessionContext(req));
  if (config.auth.transport === 'cookie') setSessionCookie(res, result.token, result.expiresAt);
  return created(res, authPayload(result), 'Your account is ready.');
}

export async function login(req: Request, res: Response) {
  const result = await authService.loginUser(req.body, sessionContext(req));
  if (config.auth.transport === 'cookie') setSessionCookie(res, result.token, result.expiresAt);
  return ok(res, authPayload(result), 'Signed in.');
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.sessionId);
  res.clearCookie(config.auth.cookieName, { path: '/' });
  return ok(res, { ok: true }, 'Signed out.');
}

/** Current user + session metadata. Powers the "restore after refresh" path. */
export async function me(req: Request, res: Response) {
  if (!req.user) throw unauthorized();
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) throw unauthorized();

  return ok(res, {
    ...serializeUser(user),
    session: {
      userId: user.id,
      mode: 'api' as const,
      startedAt: new Date().toISOString(),
    },
  });
}

/**
 * Password reset. Without a configured mail transport the token is *not*
 * emailed; the endpoint still responds identically to prevent account
 * enumeration and the response says so honestly in development.
 */
export async function forgotPassword(req: Request, res: Response) {
  const email = String(req.body.email).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });

  let devToken: string | undefined;
  if (user) {
    const token = await createPasswordResetToken(user.id);
    if (!config.isProduction) devToken = token;
  }

  return ok(
    res,
    {
      ok: true,
      // Never confirm whether the address exists.
      delivered: false,
      ...(devToken ? { devToken, note: 'Email delivery is not configured; token returned in development only.' } : {}),
    },
    'If that email has an account, a reset link has been created.',
  );
}

export async function resetPassword(req: Request, res: Response) {
  const userId = await consumePasswordResetToken(String(req.body.token));
  if (!userId) throw badRequest('That reset link is invalid or has expired.');

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw notFound('That account no longer exists.');

  const passwordHash = await hashPassword(String(req.body.password));
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  await authService.resetAllSessions(userId);

  return ok(res, { ok: true }, 'Your password has been reset. Please sign in.');
}

export async function changePassword(req: Request, res: Response) {
  if (!req.user) throw unauthorized();
  await authService.changePassword(
    req.user.id,
    String(req.body.currentPassword),
    String(req.body.newPassword),
    req.sessionId,
  );
  return ok(res, { ok: true }, 'Your password has been updated.');
}
