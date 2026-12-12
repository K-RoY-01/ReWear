import { config, DEMO_ACCOUNT } from '@/constants/config';
import { apiClient, apiUrl, resolveAssetUrl, setAuthToken } from '@/lib/api-client';
import { uid } from '@/lib/utils';
import { provisionWorkspace } from '@/services/demo/provision';
import { latency, writeDb } from '@/services/demo/db';
import { endpoints } from '@/services/http/endpoints';
import { readSession, writeSession } from '@/services/session';
import type { AuthSession, User } from '@/types';

export class AuthError extends Error {}

export interface AuthResult {
  user: User;
  session: AuthSession;
  /** Always surfaced in the UI so demo sign-in is never presented as real. */
  demo: boolean;
}

const emptyPreferences = (): User['preferences'] => ({
  fashionInterests: [],
  preferredCategories: [],
  preferredStyles: [],
  sustainabilityInterests: [],
  climate: 'Not specified',
  onboardingComplete: false,
  notifications: {
    requests: true,
    listings: true,
    sustainability: true,
    productUpdates: false,
    emailDigest: false,
  },
});

function findUserByEmail(email: string): User | undefined {
  return writeDb((db) => db.users.find((user) => user.email.toLowerCase() === email.toLowerCase()));
}

/**
 * Absolute URL that begins the Google consent flow.
 *
 * A full navigation is required: the endpoint replies with a 302 to Google, and
 * `fetch` cannot follow a cross-origin redirect that must end in the address
 * bar for consent to be granted.
 */
export function googleSignInUrl(): string {
  return apiUrl(endpoints.auth.googleStart);
}

export interface AuthProviders {
  password: boolean;
  google: boolean;
}

/** Which sign-in methods this deployment offers. Fails closed to password-only. */
export function fetchAuthProviders(): Promise<AuthProviders> {
  if (config.isDemo) return Promise.resolve({ password: true, google: false });
  return apiClient
    .get<AuthProviders>(endpoints.auth.providers)
    .catch(() => ({ password: true, google: false }));
}

export const authService = {
  isDemo: config.isDemo,

  getSession(): AuthSession | null {
    return readSession();
  },

  async getCurrentUser(): Promise<User | null> {
    if (!config.isDemo) {
      /**
       * In API mode the session lives in an httpOnly cookie, so the browser —
       * not localStorage — is the source of truth. Ask the server who we are;
       * this is what restores a session after a refresh.
       */
      try {
        const user = await apiClient.get<User & { session?: AuthSession }>(endpoints.auth.me);
        return resolveAssetUrl(user);
      } catch {
        return null;
      }
    }

    const session = readSession();
    if (!session) return null;
    return writeDb((db) => db.users.find((u) => u.id === session.userId) ?? null);
  },

  async signUp(input: { name: string; email: string; password: string }): Promise<AuthResult> {
    if (!config.isDemo) {
      const result = await apiClient.post<AuthResult>(endpoints.auth.register, input);
      writeSession(result.session);
      setAuthToken((result as AuthResult & { token?: string }).token ?? null);
      return { ...result, user: resolveAssetUrl(result.user), demo: false };
    }

    await latency();

    const existing = findUserByEmail(input.email);
    if (existing) {
      throw new AuthError('An account with that email already exists. Try signing in instead.');
    }

    const user: User = {
      id: uid('user'),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      location: 'Dhaka, Bangladesh',
      joinedAt: new Date().toISOString(),
      isDemoAccount: true,
      preferences: emptyPreferences(),
    };

    // Every new demo account gets its own populated, internally-consistent workspace.
    const workspace = provisionWorkspace(user);

    writeDb((db) => {
      db.users.push(user);
      db.wardrobe.push(...workspace.wardrobe);
      db.outfits.push(...workspace.outfits);
      db.requests.push(...workspace.requests);
      db.transactions.push(...workspace.transactions);
      db.activities.push(...workspace.activities);
      db.notifications.push(...workspace.notifications);
      return true;
    });

    const session: AuthSession = {
      userId: user.id,
      mode: 'demo',
      startedAt: new Date().toISOString(),
    };
    writeSession(session);

    return { user, session, demo: true };
  },

  async signIn(input: {
    email: string;
    password: string;
    /** false = end this session when the browser closes; true = stay signed in. */
    remember?: boolean;
  }): Promise<AuthResult> {
    const remember = input.remember !== false;
    if (!config.isDemo) {
      const result = await apiClient.post<AuthResult>(endpoints.auth.login, {
        email: input.email,
        password: input.password,
        remember,
      });
      writeSession(result.session, remember);
      setAuthToken((result as AuthResult & { token?: string }).token ?? null);
      return { ...result, user: resolveAssetUrl(result.user), demo: false };
    }

    await latency();

    const user = findUserByEmail(input.email);
    if (!user) {
      throw new AuthError('No demo account matches that email. Use the demo account button to explore.');
    }

    const session: AuthSession = {
      userId: user.id,
      mode: 'demo',
      startedAt: new Date().toISOString(),
    };
    writeSession(session, remember);
    return { user, session, demo: true };
  },

  /** One-click demo access. Explicit in code and in the UI about what it is. */
  async signInAsDemo(): Promise<AuthResult> {
    if (!config.isDemo) {
      // There is no public "demo sign-in" endpoint on a real backend: enter the
      // seeded development account's credentials instead of faking a session.
      const result = await apiClient.post<AuthResult>(endpoints.auth.login, {
        email: DEMO_ACCOUNT.email,
        password: DEMO_ACCOUNT.password,
      });
      writeSession(result.session);
      setAuthToken((result as AuthResult & { token?: string }).token ?? null);
      return { ...result, user: resolveAssetUrl(result.user), demo: false };
    }

    await latency();
    const user = findUserByEmail(DEMO_ACCOUNT.email);
    if (!user) throw new AuthError('The demo account is missing. Reset demo data and try again.');

    const session: AuthSession = {
      userId: user.id,
      mode: 'demo',
      startedAt: new Date().toISOString(),
    };
    writeSession(session);
    return { user, session, demo: true };
  },

  async signOut(): Promise<void> {
    if (!config.isDemo) {
      try {
        await apiClient.post(endpoints.auth.logout);
      } catch {
        /* sign-out locally regardless */
      }
      setAuthToken(null);
    }
    writeSession(null);
  },
};
