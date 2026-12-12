/**
 * Google sign-in (OAuth 2.0 authorisation-code flow with PKCE).
 *
 * Deliberately dependency-free: the two network calls are plain `fetch` and the
 * state/PKCE envelope is HMAC-signed with `AUTH_SECRET`. That keeps the attack
 * surface small — no third-party passport strategy silently deciding which
 * claims to trust.
 *
 * Trust model:
 *  - The `state` round-trips in an httpOnly cookie and must come back identical,
 *    which stops login-CSRF (an attacker completing a flow you did not start).
 *  - The PKCE verifier never leaves the server, so an intercepted authorisation
 *    code is useless on its own.
 *  - The email is only accepted when Google reports `email_verified`. Google
 *    always verifies addresses it issues, but the check keeps that an explicit
 *    invariant rather than an assumption.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { User } from '@prisma/client';
import { config } from '../config/env';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';
import { badRequest, conflict, unauthorized } from '../utils/errors';

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo';

/** Carries the signed state + PKCE verifier between /start and /callback. */
export const OAUTH_COOKIE = 'rewear_google_oauth';
/** Short-lived: the user has ten minutes to finish at Google. */
export const OAUTH_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

const STATE_BYTES = 24;

interface StateEnvelope {
  state: string;
  verifier: string;
  issuedAt: number;
}

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  picture: string | null;
}

const base64url = (input: Buffer | string) => Buffer.from(input).toString('base64url');

function hmac(payload: string): string {
  return createHmac('sha256', config.auth.secret).update(payload).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Builds the consent URL and the cookie value that must survive the round trip.
 *
 * `redirectUri` is derived by the caller from the incoming request, so the same
 * build works on localhost and on a deployed host without extra configuration —
 * as long as that exact URI is registered in the Google console.
 */
export function beginAuthorization(redirectUri: string): { url: string; cookieValue: string } {
  const state = randomBytes(STATE_BYTES).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');

  const envelope: StateEnvelope = { state, verifier, issuedAt: Date.now() };
  const payload = base64url(JSON.stringify(envelope));
  const cookieValue = `${payload}.${hmac(payload)}`;

  const url = new URL(AUTH_ENDPOINT);
  url.searchParams.set('client_id', config.google.clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  // Always show the account chooser instead of silently reusing the last
  // account — on a shared machine that is the difference between "sign in" and
  // "sign in as whoever used this laptop last".
  url.searchParams.set('prompt', 'select_account');

  return { url: url.toString(), cookieValue };
}

/** Verifies the signature and lifetime of the cookie written by `beginAuthorization`. */
export function readStateCookie(raw: string | undefined): StateEnvelope | null {
  if (!raw) return null;

  const [payload, signature] = raw.split('.');
  if (!payload || !signature) return null;
  if (!safeEqual(signature, hmac(payload))) {
    logger.warn('google oauth: state cookie signature mismatch');
    return null;
  }

  try {
    const envelope = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as StateEnvelope;
    if (!envelope?.state || !envelope?.verifier) return null;
    if (Date.now() - envelope.issuedAt > OAUTH_COOKIE_MAX_AGE_MS) return null;
    return envelope;
  } catch {
    return null;
  }
}

export function redirectUriFor(req: { protocol: string; get(name: string): string | undefined }): string {
  if (config.google.redirectUri) return config.google.redirectUri;
  const host = req.get('host') ?? `localhost:${config.port}`;
  return `${req.protocol}://${host}/api/auth/google/callback`;
}

interface UserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  given_name?: string;
  picture?: string;
}

/**
 * Exchanges the authorisation code for tokens and returns the profile Google
 * vouches for. Any failure is reported as a single generic error: the client is
 * mid-redirect and cannot act on the detail, but the operator can see it in the
 * logs.
 */
export async function exchangeCodeForProfile(input: {
  code: string;
  verifier: string;
  redirectUri: string;
}): Promise<GoogleProfile> {
  const body = new URLSearchParams({
    code: input.code,
    client_id: config.google.clientId,
    client_secret: config.google.clientSecret,
    redirect_uri: input.redirectUri,
    grant_type: 'authorization_code',
    code_verifier: input.verifier,
  });

  let accessToken: string | undefined;
  try {
    const tokenResponse = await fetch(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    });

    const tokenBody = (await tokenResponse.json().catch(() => null)) as
      | { access_token?: string; error?: string; error_description?: string }
      | null;

    if (!tokenResponse.ok || !tokenBody?.access_token) {
      logger.error(
        { status: tokenResponse.status, error: tokenBody?.error },
        'google oauth: token exchange refused',
      );
      throw unauthorized('Google sign-in could not be completed. Please try again.');
    }
    accessToken = tokenBody.access_token;
  } catch (error) {
    if (error instanceof Error && error.name === 'AppError') throw error;
    logger.error({ err: error }, 'google oauth: token exchange failed');
    throw unauthorized('We could not reach Google. Please try again in a moment.');
  }

  try {
    const infoResponse = await fetch(USERINFO_ENDPOINT, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    if (!infoResponse.ok) {
      logger.error({ status: infoResponse.status }, 'google oauth: userinfo refused');
      throw unauthorized('Google did not return your profile. Please try again.');
    }

    const info = (await infoResponse.json()) as UserInfoResponse;
    if (!info.sub || !info.email) {
      throw unauthorized('Google did not return an email address for that account.');
    }
    if (info.email_verified === false || info.email_verified === 'false') {
      throw badRequest('That Google account has an unverified email address.');
    }

    return {
      googleId: info.sub,
      email: info.email.trim().toLowerCase(),
      name: (info.name ?? info.given_name ?? info.email.split('@')[0]).trim(),
      picture: info.picture ?? null,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AppError') throw error;
    logger.error({ err: error }, 'google oauth: userinfo request failed');
    throw unauthorized('We could not read your Google profile. Please try again.');
  }
}

/**
 * Maps a verified Google profile onto a ReWear user.
 *
 * Linking rule: a Google address that matches an existing account is attached
 * to that account rather than creating a duplicate, because Google has already
 * proven control of the address — which is exactly what the password flow
 * would have checked. An account already linked to a *different* Google id is
 * refused instead of silently re-pointed.
 */
export async function findOrLinkUser(
  profile: GoogleProfile,
): Promise<{ user: User; created: boolean }> {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ googleId: profile.googleId }, { email: profile.email }] },
  });

  if (existing) {
    if (existing.googleId && existing.googleId !== profile.googleId) {
      throw conflict('That email is already linked to a different Google account.');
    }
    if (existing.googleId === profile.googleId && existing.avatarUrl) {
      return { user: existing, created: false };
    }

    const user = await prisma.user.update({
      where: { id: existing.id },
      data: {
        googleId: profile.googleId,
        // Only fill a missing avatar — never overwrite one chosen in-app.
        ...(existing.avatarUrl ? {} : { avatarUrl: profile.picture }),
      },
    });
    logger.info({ userId: user.id }, 'google account linked to existing user');
    return { user, created: false };
  }

  try {
    const user = await prisma.user.create({
      data: {
        name: profile.name,
        email: profile.email,
        googleId: profile.googleId,
        avatarUrl: profile.picture,
        // No password: this account signs in with Google only.
        passwordHash: null,
      },
    });
    logger.info({ userId: user.id }, 'user created via google sign-in');
    return { user, created: true };
  } catch (error) {
    // Two tabs racing through consent can both reach the create; the loser
    // re-reads the winner's row instead of surfacing a 500.
    const raced = await prisma.user.findFirst({ where: { googleId: profile.googleId } });
    if (raced) return { user: raced, created: false };
    throw error;
  }
}
