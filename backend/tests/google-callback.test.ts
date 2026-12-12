/**
 * End-to-end callback test with Google stubbed out.
 *
 * The consent screen cannot be automated, but everything after it can: the
 * token exchange, the userinfo read, the account upsert, the session cookie and
 * the redirect. `fetch` is replaced with a fake that answers like Google so the
 * real controller, service and cookie handling all run for real.
 *
 * If this passes, a real-world bounce back to /login is environmental (cookie
 * rejected by the browser, wrong transport, mismatch between the browser origin
 * and the API origin), not a defect in the flow.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';

// Configure Google *before* the app is imported: `config` is built once at
// module load, so the credentials must already be in place.
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
delete process.env.GOOGLE_REDIRECT_URI;

const EMAIL = 'callback-test@rewear.test';
const GOOGLE_SUB = 'google-sub-callback-test';

let app: Express;
let prisma: (typeof import('../src/config/prisma'))['prisma'];
let request: typeof import('supertest')['default'];

function fakeGoogle(input: string | URL | Request): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

  if (url.includes('oauth2.googleapis.com/token')) {
    return Promise.resolve(
      new Response(JSON.stringify({ access_token: 'fake-access-token', expires_in: 3599 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
  }

  if (url.includes('openidconnect.googleapis.com')) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          sub: GOOGLE_SUB,
          email: EMAIL,
          email_verified: true,
          name: 'Callback Test',
          picture: 'https://lh3.googleusercontent.com/a/callback-test',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
  }

  return Promise.resolve(new Response('unexpected host', { status: 500 }));
}

/** Pulls `name=value` pairs out of a Set-Cookie header array. */
function cookiePairs(setCookie: string[] | string | undefined): string[] {
  const list = setCookie === undefined ? [] : Array.isArray(setCookie) ? setCookie : [setCookie];
  return list.map((entry) => entry.split(';')[0]);
}

describe('google callback, end to end', () => {
  beforeAll(async () => {
    ({ prisma } = await import('../src/config/prisma'));
    request = (await import('supertest')).default;
    const { createApp } = await import('../src/app');
    app = createApp();

    vi.stubGlobal('fetch', fakeGoogle);
    await prisma.user.deleteMany({ where: { email: EMAIL } });
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    if (prisma) {
      await prisma.user.deleteMany({ where: { email: EMAIL } }).catch(() => undefined);
      await prisma.$disconnect().catch(() => undefined);
    }
  });

  it('exchanges the code, sets a real session cookie and lands the user signed in', async () => {
    // 1. Browser leaves for Google; the state cookie is planted here.
    const start = await request(app).get('/api/auth/google/start').expect(302);
    const startCookies = cookiePairs(start.headers['set-cookie']);
    expect(startCookies.some((c) => c.startsWith('rewear_google_oauth='))).toBe(true);

    const location = new URL(start.headers.location as string);
    expect(location.origin).toBe('https://accounts.google.com');
    const state = location.searchParams.get('state');
    expect(state).toBeTruthy();

    // 2. Google sends the browser back with the code and the cookie.
    const callback = await request(app)
      .get(`/api/auth/google/callback?code=fake-code&state=${state}`)
      .set('Cookie', startCookies)
      .expect(302);

    // A brand-new account has no preferences yet, so it goes to onboarding.
    expect(callback.headers.location).toBe('/onboarding');

    const callbackCookies = cookiePairs(callback.headers['set-cookie']);
    const sessionCookie = callbackCookies.find((c) => c.startsWith('rewear_session='));
    expect(sessionCookie).toBeTruthy();
    // The one-time state cookie must be cleared, not left behind: Express emits
    // an empty-value cookie with a past expiry.
    const clearedState = callbackCookies.find((c) => c.startsWith('rewear_google_oauth='));
    expect(clearedState).toBe('rewear_google_oauth=');

    // 3. That cookie authenticates the SPA's very next request.
    const me = await request(app).get('/api/auth/me').set('Cookie', [sessionCookie!]).expect(200);
    expect(me.body.data.email).toBe(EMAIL);

    // 4. The account exists with no password, exactly as intended.
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(stored.passwordHash).toBeNull();
    expect(stored.googleId).toBe(GOOGLE_SUB);
  });

  it('sends a returning, onboarding-complete user to the app instead', async () => {
    await prisma.user.update({ where: { email: EMAIL }, data: { onboardingComplete: true } });

    const start = await request(app).get('/api/auth/google/start').expect(302);
    const state = new URL(start.headers.location as string).searchParams.get('state');

    const callback = await request(app)
      .get(`/api/auth/google/callback?code=fake-code&state=${state}`)
      .set('Cookie', cookiePairs(start.headers['set-cookie']))
      .expect(302);

    expect(callback.headers.location).toBe('/app');
  });

  it('refuses a state that does not match the cookie', async () => {
    const start = await request(app).get('/api/auth/google/start').expect(302);
    const startCookies = cookiePairs(start.headers['set-cookie']);

    const response = await request(app)
      .get('/api/auth/google/callback?code=fake-code&state=wrong-state-value')
      .set('Cookie', startCookies)
      .expect(302);

    expect(response.headers.location).toBe('/login?error=google_state');
  });

  it('refuses a callback that arrives without the cookie at all', async () => {
    const response = await request(app)
      .get('/api/auth/google/callback?code=fake-code&state=anything')
      .expect(302);

    expect(response.headers.location).toBe('/login?error=google_expired');
  });
});
