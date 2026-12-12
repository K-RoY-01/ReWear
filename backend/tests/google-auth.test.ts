/**
 * Google sign-in.
 *
 * The live handshake needs real credentials and a human at the consent screen,
 * so what is covered here is everything either side of it: capability
 * advertisement, the state/PKCE envelope, account creation and linking rules,
 * and the password-path guard for accounts that have no password.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, getApp, prisma, resetDatabase } from './helpers';
import * as authService from '../src/services/auth.service';
import {
  beginAuthorization,
  findOrLinkUser,
  readStateCookie,
  type GoogleProfile,
} from '../src/services/google-oauth.service';

const profile = (overrides: Partial<GoogleProfile> = {}): GoogleProfile => ({
  googleId: `google-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  email: `google-${Math.random().toString(36).slice(2, 10)}@rewear.test`,
  name: 'Google Person',
  picture: 'https://lh3.googleusercontent.com/a/photo',
  ...overrides,
});

describe('google sign-in', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('capability advertisement', () => {
    it('reports password-only auth when no Google credentials are configured', async () => {
      const response = await request(getApp()).get('/api/auth/providers').expect(200);
      expect(response.body.data).toEqual({ password: true, google: false });
    });

    it('refuses to begin the flow without credentials instead of redirecting', async () => {
      const response = await request(getApp()).get('/api/auth/google/start').expect(404);
      expect(response.body.success).toBe(false);
      expect(response.headers.location).toBeUndefined();
    });

    it('bounces the callback back to the login screen with a reason', async () => {
      const response = await request(getApp())
        .get('/api/auth/google/callback?code=abc&state=xyz')
        .expect(302);

      // No configuration is the first gate, so that is the reason reported.
      expect(response.headers.location).toBe('/login?error=google_not_configured');
    });
  });

  describe('state and PKCE envelope', () => {
    it('builds a consent URL whose state matches the signed cookie', () => {
      const { url, cookieValue } = beginAuthorization(
        'http://localhost:5000/api/auth/google/callback',
      );
      const parsed = new URL(url);

      expect(`${parsed.origin}${parsed.pathname}`).toBe(
        'https://accounts.google.com/o/oauth2/v2/auth',
      );
      expect(parsed.searchParams.get('response_type')).toBe('code');
      expect(parsed.searchParams.get('scope')).toBe('openid email profile');
      expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
      expect(parsed.searchParams.get('code_challenge')).toBeTruthy();
      expect(parsed.searchParams.get('prompt')).toBe('select_account');
      expect(parsed.searchParams.get('redirect_uri')).toBe(
        'http://localhost:5000/api/auth/google/callback',
      );

      const stored = readStateCookie(cookieValue);
      expect(stored).not.toBeNull();
      expect(stored?.state).toBe(parsed.searchParams.get('state'));
      // The verifier must never appear in the URL that leaves the server.
      expect(url).not.toContain(stored!.verifier);
    });

    it('rejects a tampered or missing cookie', () => {
      const { cookieValue } = beginAuthorization('http://localhost:5000/api/auth/google/callback');
      const last = cookieValue.slice(-1);
      const tampered = `${cookieValue.slice(0, -1)}${last === 'A' ? 'B' : 'A'}`;

      expect(readStateCookie(tampered)).toBeNull();
      expect(readStateCookie(undefined)).toBeNull();
      expect(readStateCookie('')).toBeNull();
      expect(readStateCookie('not-a-cookie')).toBeNull();
    });

    it('issues a distinct state per attempt', () => {
      const first = beginAuthorization('http://localhost:5000/cb');
      const second = beginAuthorization('http://localhost:5000/cb');
      expect(readStateCookie(first.cookieValue)?.state).not.toBe(
        readStateCookie(second.cookieValue)?.state,
      );
    });
  });

  describe('account mapping', () => {
    it('creates a password-less account on first sign-in', async () => {
      const details = profile();
      const { user, created } = await findOrLinkUser(details);

      expect(created).toBe(true);
      expect(user.email).toBe(details.email);
      expect(user.googleId).toBe(details.googleId);
      expect(user.passwordHash).toBeNull();
      expect(user.avatarUrl).toBe(details.picture);
    });

    it('returns the same account on a repeat sign-in without duplicating it', async () => {
      const details = profile();
      const first = await findOrLinkUser(details);
      const second = await findOrLinkUser(details);

      expect(second.created).toBe(false);
      expect(second.user.id).toBe(first.user.id);

      const count = await prisma.user.count({ where: { googleId: details.googleId } });
      expect(count).toBe(1);
    });

    it('links Google to an existing password account with the same email', async () => {
      const existing = await createUser({ name: 'Existing Person' });
      const { user, created } = await findOrLinkUser(
        profile({ email: existing.email, name: 'Existing Person' }),
      );

      expect(created).toBe(false);
      expect(user.id).toBe(existing.id);
      expect(user.googleId).toBeTruthy();
      // The password still works — linking is additive, never destructive.
      expect(user.passwordHash).not.toBeNull();
    });

    it('never overwrites an avatar the user already chose', async () => {
      const existing = await createUser();
      await prisma.user.update({
        where: { id: existing.id },
        data: { avatarUrl: 'https://example.test/my-own-avatar.png' },
      });

      const { user } = await findOrLinkUser(
        profile({ email: existing.email, picture: 'https://lh3.googleusercontent.com/a/other' }),
      );

      expect(user.avatarUrl).toBe('https://example.test/my-own-avatar.png');
    });

    it('refuses to re-point an account already linked to another Google id', async () => {
      const existing = await createUser();
      await findOrLinkUser(profile({ email: existing.email, googleId: 'google-first-owner' }));

      await expect(
        findOrLinkUser(profile({ email: existing.email, googleId: 'google-someone-else' })),
      ).rejects.toThrow(/already linked to a different Google account/i);
    });
  });

  describe('password endpoints for Google-only accounts', () => {
    it('tells the user to use Google instead of reporting a wrong password', async () => {
      const details = profile();
      await findOrLinkUser(details);

      const response = await request(getApp())
        .post('/api/auth/login')
        .send({ email: details.email, password: 'anything123' })
        .expect(401);

      expect(response.body.message).toMatch(/signs in with Google/i);
    });

    it('refuses a password change when there is no password to change', async () => {
      const { user } = await findOrLinkUser(profile());

      // Calls the service directly so the guard is what rejects, not the
      // authentication middleware in front of the route.
      await expect(
        authService.changePassword(user.id, 'whatever1', 'brandnew1'),
      ).rejects.toThrow(/no password to change/i);
    });
  });
});
