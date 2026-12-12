/**
 * "Continue with Google" for the sign-in and sign-up screens.
 *
 * The section asks the API which providers it offers and renders nothing when
 * Google is not configured, so a deployment without OAuth credentials shows a
 * clean password form instead of a button that dead-ends. The probe result is
 * cached in a module-level promise: both auth screens mount at most once per
 * page load, and the answer cannot change without a redeploy.
 */
import { useEffect, useState } from 'react';
import { fetchAuthProviders, googleSignInUrl } from '@/services/auth.service';
import { cn } from '@/lib/utils';

let providersPromise: Promise<{ google: boolean }> | null = null;

function loadProviders() {
  providersPromise ??= fetchAuthProviders();
  return providersPromise;
}

/** The four-colour Google "G". Inline so it needs no network request. */
function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 18" aria-hidden className={className} focusable="false">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}

export interface GoogleAuthSectionProps {
  /** "Sign in" on the login screen, "Sign up" on the registration screen. */
  action?: 'sign in' | 'sign up';
  className?: string;
}

export function GoogleAuthSection({ action = 'sign in', className }: GoogleAuthSectionProps) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    void loadProviders().then((providers) => {
      if (active) setEnabled(providers.google);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!enabled) return null;

  return (
    <div className={cn('space-y-5', className)}>
      <button
        type="button"
        onClick={() => {
          // Full navigation, not fetch: the endpoint 302s to Google.
          window.location.assign(googleSignInUrl());
        }}
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-line-strong bg-white px-6 text-[0.9375rem] font-medium text-ink transition-colors hover:bg-cream-deep focus-ring"
      >
        <GoogleMark className="h-[18px] w-[18px]" />
        Continue with Google
      </button>

      <div className="flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <span className="text-2xs font-medium uppercase tracking-[0.08em] text-muted">
          or {action} with email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
