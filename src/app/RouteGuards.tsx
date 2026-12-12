import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { PageLoader } from '@/components/common/States';

/** Blocks the workspace until a session exists, preserving the target route. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-cream">
        <PageLoader label="Checking your session…" />
      </div>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}

/** Sends already-signed-in users straight to the workspace. */
export function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-cream">
        <PageLoader label="Loading…" />
      </div>
    );
  }

  if (status === 'authenticated' && user) {
    const from = (location.state as { from?: string } | null)?.from;
    if (from && from.startsWith('/app')) return <Navigate to={from} replace />;
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
}

/**
 * Onboarding is optional: users can skip it, and it is skipped automatically
 * once completed.
 */
export function RequireOnboardingEntry({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-cream">
        <PageLoader label="Loading…" />
      </div>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (user?.preferences.onboardingComplete) {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
}
