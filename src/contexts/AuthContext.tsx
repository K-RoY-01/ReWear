import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authService } from '@/services/auth.service';
import { currentUserId, subscribeToSession, writeSession } from '@/services/session';
import { config } from '@/constants/config';
import type { AuthSession, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  session: AuthSession | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  isDemo: boolean;
  signIn: (input: {
    email: string;
    password: string;
    /** false = end this session when the browser closes. Omitted means true. */
    remember?: boolean;
  }) => Promise<{ demo: boolean }>;
  signUp: (input: { name: string; email: string; password: string }) => Promise<{ demo: boolean }>;
  signInAsDemo: () => Promise<{ demo: boolean }>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<AuthSession | null>(authService.getSession());
  const [status, setStatus] = useState<AuthContextValue['status']>('loading');
  const queryClient = useQueryClient();

  const load = useCallback(async () => {
    const stored = authService.getSession();

    /*
     * In API mode the httpOnly cookie — not localStorage — is the source of
     * truth. A Google sign-in completes as a full-page redirect back from
     * Google, so no browser code ran to record a local session; without this
     * probe the app would read "no local session", declare the visitor signed
     * out, and bounce a perfectly valid cookie back to /login. Asking the server
     * also repairs a stale local record after the cookie has expired.
     */
    if (!stored && !config.isDemo) {
      const nextUser = await authService.getCurrentUser().catch(() => null);
      if (nextUser) {
        const adopted: AuthSession = {
          userId: nextUser.id,
          mode: 'api',
          startedAt: new Date().toISOString(),
        };
        writeSession(adopted);
        setSession(adopted);
        setUser(nextUser);
        setStatus('authenticated');
        return;
      }
      setUser(null);
      setSession(null);
      setStatus('anonymous');
      return;
    }

    setSession(stored);
    if (!stored) {
      setUser(null);
      setStatus('anonymous');
      return;
    }
    try {
      const nextUser = await authService.getCurrentUser();
      setUser(nextUser);
      setStatus(nextUser ? 'authenticated' : 'anonymous');
    } catch {
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Keep multiple tabs (and the demo reset action) in sync.
  useEffect(() => {
    const unsubscribe = subscribeToSession(() => void load());
    return () => {
      unsubscribe();
    };
  }, [load]);
  useEffect(() => {
    const handler = () => void load();
    window.addEventListener('storage', handler);
    window.addEventListener('rewear:session-changed', handler);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener('rewear:session-changed', handler);
    };
  }, [load]);

  const afterAuth = useCallback(
    async (nextUser: User) => {
      setUser(nextUser);
      setSession(authService.getSession());
      setStatus('authenticated');
      // Drop any cached data belonging to a previous demo account.
      queryClient.clear();
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      status,
      isDemo: config.isDemo || session?.mode === 'demo',
      refreshUser: async () => {
        const next = await authService.getCurrentUser();
        setUser(next);
      },
      setUser,
      signIn: async (input) => {
        const result = await authService.signIn(input);
        await afterAuth(result.user);
        return { demo: result.demo };
      },
      signUp: async (input) => {
        const result = await authService.signUp(input);
        await afterAuth(result.user);
        return { demo: result.demo };
      },
      signInAsDemo: async () => {
        const result = await authService.signInAsDemo();
        await afterAuth(result.user);
        return { demo: result.demo };
      },
      signOut: async () => {
        await authService.signOut();
        setUser(null);
        setSession(null);
        setStatus('anonymous');
        queryClient.clear();
      },
    }),
    [user, session, status, afterAuth, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** Convenience for screens that are already behind the auth guard. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser requires an authenticated session');
  return user;
}

export const activeUserId = currentUserId;
