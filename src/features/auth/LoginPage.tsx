import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowRight, Eye, EyeOff, Info, Mail, Sparkles } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { Button } from '@/components/common/Button';
import { Checkbox, Field, Input } from '@/components/forms/Field';
import { Modal } from '@/components/common/Modal';
import { loginSchema, type LoginValues } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { DEMO_ACCOUNT } from '@/constants/config';
import { GoogleAuthSection } from './GoogleAuthSection';
import { AuthError } from '@/services/auth.service';

/**
 * Reasons the OAuth callback can bounce back with. The callback is a browser
 * redirect, so the failure has to be explained here rather than in a JSON body.
 */
const OAUTH_ERRORS: Record<string, string> = {
  google_denied: 'Google sign-in was cancelled. You can try again or use your password.',
  google_expired: 'That Google sign-in took too long and expired. Please try again.',
  google_state: 'That sign-in attempt could not be verified. Please try again.',
  google_no_code: 'Google did not return a sign-in code. Please try again.',
  google_failed: 'We could not complete Google sign-in. Please try again, or use your password.',
  google_not_configured: 'Google sign-in is not configured on this server.',
};

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signInAsDemo } = useAuth();
  const { success, error: toastError } = useToast();
  const { isDemo } = useDemoMode();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(() => {
    const code = new URLSearchParams(location.search).get('error');
    return code ? (OAUTH_ERRORS[code] ?? OAUTH_ERRORS.google_failed) : null;
  });
  const [demoLoading, setDemoLoading] = useState(false);
  // `/forgot-password` redirects here with ?reset=1 so the reset dialog opens.
  const [forgotOpen, setForgotOpen] = useState(
    () => new URLSearchParams(location.search).get('reset') === '1',
  );
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: true },
  });

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    try {
      const result = await signIn({
        email: values.email,
        password: values.password,
        remember: values.remember ?? true,
      });
      success(
        result.demo ? 'Signed in to the demo workspace' : 'Welcome back',
        result.demo
          ? 'This is a local demo session — no real credentials were verified.'
          : 'You are signed in.',
      );
      navigate(from ?? '/app', { replace: true });
    } catch (error) {
      const message =
        error instanceof AuthError
          ? error.message
          : 'We could not sign you in. Please try again in a moment.';
      setFormError(message);
      toastError('Sign-in failed', message);
    }
  };

  const handleDemo = async () => {
    setFormError(null);
    setDemoLoading(true);
    try {
      await signInAsDemo();
      success('Demo workspace ready', 'Signed in with the sample account — clearly labelled as demo.');
      navigate('/app', { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Demo sign-in failed.';
      setFormError(message);
      toastError('Demo sign-in failed', message);
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your wardrobe, saved outfits and circular marketplace activity."
      footer={
        <p className="text-center text-[0.8125rem] text-muted">
          New to ReWear?{' '}
          <Link to="/signup" className="font-medium text-forest underline-offset-2 hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      {isDemo && (
        <div className="mb-6 rounded-xl border border-peach-200 bg-peach-100/60 p-4">
          <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-[#8B4E30]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Demo mode is active
          </p>
          <p className="mt-1 text-[0.8125rem] leading-relaxed text-[#8B5B3E]">
            No backend is connected, so sign-in works against a local sample account stored in this
            browser. It is not real authentication.
          </p>
          <Button
            variant="peach"
            size="md"
            className="mt-3 w-full"
            onClick={() => void handleDemo()}
            loading={demoLoading}
            loadingLabel="Preparing your demo workspace…"
          >
            Continue with the demo account
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
          <p className="mt-2 text-center text-2xs text-[#8B5B3E]">
            {DEMO_ACCOUNT.email} · pre-loaded wardrobe & activity
          </p>
        </div>
      )}

      <GoogleAuthSection action="sign in" className="mb-6" />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#E8C7C2] bg-[#FBEDEB] p-3 text-[0.8125rem] text-[#96382E]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{formError}</span>
          </div>
        )}

        <Field label="Email address" htmlFor="email" required error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            leadingIcon={<Mail className="h-4 w-4" />}
            invalid={Boolean(errors.email)}
            {...register('email')}
          />
        </Field>

        <Field label="Password" htmlFor="password" required error={errors.password?.message}>
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            invalid={Boolean(errors.password)}
            trailingSlot={
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-cream-deep hover:text-ink focus-ring"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
              </button>
            }
            {...register('password')}
          />
        </Field>

        <div className="flex items-center justify-between gap-3">
          <Checkbox label="Remember me" {...register('remember')} />
          <button
            type="button"
            onClick={() => {
              setForgotSent(false);
              setForgotOpen(true);
            }}
            className="rounded text-[0.8125rem] font-medium text-forest underline-offset-2 hover:underline focus-ring"
          >
            Forgot password?
          </button>
        </div>

        <Button type="submit" size="lg" fullWidth loading={isSubmitting} loadingLabel="Signing in…">
          Sign in
        </Button>

        {isDemo && (
          <p className="flex items-start gap-1.5 rounded-lg bg-cream-deep/70 p-2.5 text-2xs leading-relaxed text-muted">
            <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            Any email that exists in this browser's demo data will sign in. Passwords are not checked
            in demo mode.
          </p>
        )}
      </form>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset your password"
        description={
          isDemo
            ? 'Password reset is not connected in demo mode. This shows the production flow.'
            : 'Enter your email address and we will send a reset link.'
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setForgotOpen(false)}>
              {forgotSent ? 'Close' : 'Cancel'}
            </Button>
            {!forgotSent && (
              <Button
                onClick={() => {
                  setForgotSent(true);
                  success(
                    'Reset link requested',
                    isDemo
                      ? 'Demo mode: no email was actually sent.'
                      : 'Check your inbox for the reset link.',
                  );
                }}
              >
                Send reset link
              </Button>
            )}
          </>
        }
      >
        {forgotSent ? (
          <p className="text-sm leading-relaxed text-muted">
            {isDemo
              ? 'In demo mode this step is informational only — no email was sent and no password was changed.'
              : 'If an account exists for that address, a reset link is on its way.'}
          </p>
        ) : (
          <Field
            label="Email address"
            htmlFor="forgot-email"
            hint={isDemo ? 'Demo mode does not send email.' : undefined}
          >
            <Input
              id="forgot-email"
              type="email"
              value={forgotEmail}
              onChange={(event) => setForgotEmail(event.target.value)}
              placeholder="you@example.com"
              leadingIcon={<Mail className="h-4 w-4" />}
            />
          </Field>
        )}
      </Modal>
    </AuthShell>
  );
}
