import type { Request, Response } from 'express';
import { config } from '../config/env';
import { prisma } from '../config/prisma';
import * as authService from '../services/auth.service';
import * as googleOAuth from '../services/google-oauth.service';
import {
  createPasswordResetToken,
  consumePasswordResetToken,
  createSession,
} from '../services/token.service';
import { logger } from '../utils/logger';
import { hashPassword } from '../services/password.service';
import { serializeUser } from '../utils/serializers';
import { badRequest, notFound, unauthorized } from '../utils/errors';
import { ok, created } from '../utils/http';

const sessionContext = (req: Request) => ({
  userAgent: req.get('user-agent') ?? undefined,
  ipAddress: req.ip,
});

/**
 * Writes the session cookie.
 *
 * With `remember: false` the cookie carries no `expires`, which makes it a *session cookie*: the
 * browser drops it on close. With `remember: true` it persists for the lifetime of the session row,
 * so "Remember me" has an effect on both sides of the wire instead of being decoration in the form.
 */
function setSessionCookie(res: Response, token: string, expiresAt: Date, remember = true) {
  res.cookie(config.auth.cookieName, token, {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: config.auth.cookieSameSite,
    path: '/',
    ...(remember ? { expires: expiresAt } : {}),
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

/**
 * Which sign-in methods this deployment actually offers.
 *
 * The login and sign-up screens ask for this before rendering the Google
 * button, so an instance without OAuth credentials shows the password form
 * alone instead of a button that leads to a dead end.
 */
export async function providers(_req: Request, res: Response) {
  return ok(res, {
    password: true,
    google: config.google.enabled,
  });
}

/**
 * Step 1 of the Google flow: redirect to Google's consent screen.
 *
 * The state and PKCE verifier ride along in a short-lived httpOnly cookie. It
 * is `sameSite: 'lax'` rather than the session cookie's setting on purpose —
 * the callback arrives as a top-level cross-site navigation, and `lax` is what
 * lets the cookie survive that hop without loosening it to `none`.
 */
export async function googleStart(req: Request, res: Response) {
  if (!config.google.enabled) throw notFound('Google sign-in is not configured on this server.');

  const redirectUri = googleOAuth.redirectUriFor(req);
  const { url, cookieValue } = googleOAuth.beginAuthorization(redirectUri);

  res.cookie(googleOAuth.OAUTH_COOKIE, cookieValue, {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: 'lax',
    maxAge: googleOAuth.OAUTH_COOKIE_MAX_AGE_MS,
    path: '/',
  });

  return res.redirect(url);
}

/**
 * Step 2: Google sends the browser back here.
 *
 * Every outcome ends in a redirect, never a JSON error body — the user is in a
 * browser navigation, so the failure has to land back on the sign-in screen
 * with a readable reason rather than a raw `{"success":false}` page.
 */
export async function googleCallback(req: Request, res: Response) {
  const fail = (reason: string) => {
    res.clearCookie(googleOAuth.OAUTH_COOKIE, { path: '/' });
    return res.redirect(`/login?error=${reason}`);
  };

  if (!config.google.enabled) return fail('google_not_configured');
  if (typeof req.query.error === 'string') return fail('google_denied');

  const stored = googleOAuth.readStateCookie(req.cookies?.[googleOAuth.OAUTH_COOKIE]);
  if (!stored) return fail('google_expired');

  const state = typeof req.query.state === 'string' ? req.query.state : '';
  if (state !== stored.state) {
    logger.warn('google oauth: state mismatch on callback');
    return fail('google_state');
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code) return fail('google_no_code');

  try {
    const profile = await googleOAuth.exchangeCodeForProfile({
      code,
      verifier: stored.verifier,
      redirectUri: googleOAuth.redirectUriFor(req),
    });

    const { user, created } = await googleOAuth.findOrLinkUser(profile);
    const session = await createSession(user.id, sessionContext(req));

    res.clearCookie(googleOAuth.OAUTH_COOKIE, { path: '/' });
    setSessionCookie(res, session.token, session.expiresAt);

    // New accounts, and anyone who never finished onboarding, start there.
    return res.redirect(created || !user.onboardingComplete ? '/onboarding' : '/app');
  } catch (error) {
    logger.error({ err: error }, 'google oauth callback failed');
    return fail('google_failed');
  }
}

export async function register(req: Request, res: Response) {
  const result = await authService.registerUser(req.body, sessionContext(req));
  if (config.auth.transport === 'cookie') setSessionCookie(res, result.token, result.expiresAt);
  return created(res, authPayload(result), 'Your account is ready.');
}

export async function login(req: Request, res: Response) {
  const remember = req.body?.remember !== false;
  const result = await authService.loginUser(req.body, sessionContext(req));
  if (config.auth.transport === 'cookie') {
    setSessionCookie(res, result.token, result.expiresAt, remember);
  }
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
