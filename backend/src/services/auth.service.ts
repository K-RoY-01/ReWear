import { config } from '../config/env';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';
import { badRequest, conflict, unauthorized } from '../utils/errors';
import { burnPasswordCheck, hashPassword, verifyPassword } from './password.service';
import { createSession, revokeAllSessions, revokeSession } from './token.service';
import { serializeUser } from '../utils/serializers';
import type { SessionContext } from './token.service';
import type { User } from '../types/api';

export interface AuthResult {
  user: User;
  token: string;
  sessionId: string;
  expiresAt: Date;
  demo: boolean;
}

const normaliseEmail = (email: string) => email.trim().toLowerCase();

export async function registerUser(
  input: { name: string; email: string; password: string; location?: string },
  context: SessionContext,
): Promise<AuthResult> {
  const email = normaliseEmail(input.email);

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    throw conflict('An account with that email already exists. Try signing in instead.');
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      passwordHash,
      location: input.location?.trim() ?? '',
    },
  });

  const session = await createSession(user.id, context);

  return {
    user: serializeUser(user),
    token: session.token,
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
    demo: false,
  };
}

export async function loginUser(
  input: { email: string; password: string; remember?: boolean },
  context: SessionContext,
): Promise<AuthResult> {
  const email = normaliseEmail(input.email);

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    // Equalise timing so the endpoint does not reveal whether an account exists.
    await burnPasswordCheck(input.password);
    throw unauthorized('That email and password combination is not correct.');
  }

  // A Google-only account has no hash to compare against. Say so plainly rather
  // than burning a comparison and reporting a wrong password, which would leave
  // the user retyping a password that was never set.
  if (!user.passwordHash) {
    await burnPasswordCheck(input.password);
    throw unauthorized('That account signs in with Google. Use "Continue with Google" instead.');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) throw unauthorized('That email and password combination is not correct.');

  /*
   * "Remember me" extends the session row itself, not just the cookie. A cookie that outlives its
   * own session row is the classic half-fix: the browser keeps sending a token the server has
   * already dropped, so the user is signed out anyway.
   */
  const ttlMs = input.remember === false ? undefined : config.auth.sessionRememberMs;
  const session = await createSession(user.id, context, ttlMs);

  return {
    user: serializeUser(user),
    token: session.token,
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
    demo: false,
  };
}

export async function logout(sessionId: string | undefined) {
  if (sessionId) await revokeSession(sessionId);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  keepSessionId?: string,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw unauthorized();
  if (!user.passwordHash) {
    throw badRequest(
      'This account signs in with Google, so there is no password to change yet.',
    );
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw badRequest('Your current password is not correct.');

  if (currentPassword === newPassword) {
    throw badRequest('Choose a password you have not used here before.');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

  // Every other session is invalidated; the caller keeps theirs.
  await prisma.authSession.updateMany({
    where: { userId, revokedAt: null, ...(keepSessionId ? { id: { not: keepSessionId } } : {}) },
    data: { revokedAt: new Date() },
  });

  logger.info({ userId }, 'password changed; other sessions revoked');
}

export async function resetAllSessions(userId: string) {
  await revokeAllSessions(userId);
}
