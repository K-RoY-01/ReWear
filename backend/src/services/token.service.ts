/**
 * Session tokens.
 *
 * The opaque token is handed to the client (httpOnly cookie or bearer header);
 * only a SHA-256 hash is stored, so a database leak cannot be replayed. Tokens
 * are revocable server-side, unlike a bare JWT.
 */
import { createHash, randomBytes } from 'node:crypto';
import { config } from '../config/env';
import { prisma } from '../config/prisma';

export interface SessionContext {
  userAgent?: string;
  ipAddress?: string;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(
  userId: string,
  context: SessionContext = {},
  /** Overrides the default lifetime — used by "Remember me". */
  ttlMs?: number,
) {
  const token = randomBytes(48).toString('base64url');
  // `ttlMs` lets "Remember me" outlive the default session lifetime.
  const expiresAt = new Date(Date.now() + (ttlMs ?? config.auth.sessionTtlMs));

  const session = await prisma.authSession.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: context.userAgent?.slice(0, 250),
      ipAddress: context.ipAddress?.slice(0, 60),
    },
    select: { id: true, expiresAt: true },
  });

  return { token, sessionId: session.id, expiresAt: session.expiresAt };
}

export interface ResolvedSession {
  sessionId: string;
  expiresAt: Date;
  user: { id: string; name: string; email: string };
}

export async function resolveSession(token: string): Promise<ResolvedSession | null> {
  if (!token) return null;

  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      revokedAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });

  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;

  // Best-effort "last used" tracking; failures must not block the request.
  void prisma.authSession
    .update({ where: { id: session.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);

  return { sessionId: session.id, expiresAt: session.expiresAt, user: session.user };
}

export async function revokeSession(sessionId: string) {
  await prisma.authSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessions(userId: string) {
  await prisma.authSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Housekeeping — removes long-expired rows so the table stays small. */
export async function pruneExpiredSessions() {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  await prisma.authSession.deleteMany({ where: { expiresAt: { lt: cutoff } } });
}

/** One-time password-reset token (hash stored, 45 minute lifetime). */
export async function createPasswordResetToken(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 45 * 60 * 1000),
    },
  });
  return token;
}

export async function consumePasswordResetToken(token: string) {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) return null;

  await prisma.passwordResetToken.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });

  return record.userId;
}
