import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Check, Eye, EyeOff, Info, Mail, Sparkles, UserRound } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { GoogleAuthSection } from './GoogleAuthSection';
import { Button } from '@/components/common/Button';
import { Checkbox, Field, Input } from '@/components/forms/Field';
import { signUpSchema, passwordStrength, type SignUpValues } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { AuthError } from '@/services/auth.service';
import { cn } from '@/lib/utils';

export default function SignUpPage() {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const { success, error: toastError } = useToast();
  const { isDemo } = useDemoMode();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false as unknown as true,
    },
  });

  const password = watch('password') ?? '';
  const strength = passwordStrength(password);
  const strengthTone = ['bg-[#D9A9A3]', 'bg-[#D9A9A3]', 'bg-[#E5C687]', 'bg-forest-400', 'bg-forest'];

  const onSubmit = async (values: SignUpValues) => {
    setFormError(null);
    try {
      const result = await signUp({ name: values.name, email: values.email, password: values.password });
      success(
        'Account created',
        result.demo
          ? 'Demo account created in this browser. Your workspace is pre-loaded with sample data.'
          : 'Welcome to ReWear.',
      );
      navigate('/onboarding', { replace: true });
    } catch (error) {
      const message =
        error instanceof AuthError
          ? error.message
          : 'We could not create your account. Please try again.';
      setFormError(message);
      toastError('Sign-up failed', message);
    }
  };

  return (
    <AuthShell
      title="Create your ReWear account"
      subtitle="Build a digital wardrobe, analyse your clothes and keep them in circulation."
      footer={
        <p className="text-center text-[0.8125rem] text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-forest underline-offset-2 hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      {isDemo && (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-peach-200 bg-peach-100/60 p-3.5">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B4E30]" aria-hidden />
          <p className="text-[0.8125rem] leading-relaxed text-[#8B5B3E]">
            <strong className="font-semibold">Demo mode:</strong> this creates a local account in your
            browser with its own pre-loaded sample wardrobe. No email is sent and no credentials leave
            this device.
          </p>
        </div>
      )}

      <GoogleAuthSection action="sign up" className="mb-6" />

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

        <Field label="Full name" htmlFor="name" required error={errors.name?.message}>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Ayesha Rahman"
            leadingIcon={<UserRound className="h-4 w-4" />}
            invalid={Boolean(errors.name)}
            {...register('name')}
          />
        </Field>

        <Field label="Email address" htmlFor="signup-email" required error={errors.email?.message}>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            leadingIcon={<Mail className="h-4 w-4" />}
            invalid={Boolean(errors.email)}
            {...register('email')}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="signup-password"
          required
          error={errors.password?.message}
          hint={!errors.password && !password ? 'At least 8 characters with a letter and a number.' : undefined}
        >
          <Input
            id="signup-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Create a password"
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

        {password.length > 0 && (
          <div aria-live="polite">
            <div className="flex gap-1" aria-hidden>
              {[0, 1, 2, 3].map((index) => (
                <span
                  key={index}
                  className={cn(
                    'h-1 flex-1 rounded-full transition-colors duration-300',
                    index < strength.score ? strengthTone[strength.score] : 'bg-line',
                  )}
                />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">
              Password strength: <span className="font-medium text-ink">{strength.label}</span>
            </p>
          </div>
        )}

        <Field
          label="Confirm password"
          htmlFor="signup-confirm"
          required
          error={errors.confirmPassword?.message}
        >
          <Input
            id="signup-confirm"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            invalid={Boolean(errors.confirmPassword)}
            trailingSlot={
              <button
                type="button"
                onClick={() => setShowConfirm((value) => !value)}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-cream-deep hover:text-ink focus-ring"
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                aria-pressed={showConfirm}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
              </button>
            }
            {...register('confirmPassword')}
          />
        </Field>

        <div>
          <Checkbox
            label={
              <span>
                I agree to the{' '}
                <span className="font-medium text-forest underline decoration-forest-200 underline-offset-2">
                  terms of service
                </span>{' '}
                and{' '}
                <span className="font-medium text-forest underline decoration-forest-200 underline-offset-2">
                  privacy policy
                </span>
              </span>
            }
            {...register('acceptTerms')}
          />
          {errors.acceptTerms && (
            <p className="field-error" role="alert">
              <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              {errors.acceptTerms.message}
            </p>
          )}
        </div>

        <Button type="submit" size="lg" fullWidth loading={isSubmitting} loadingLabel="Creating your account…">
          Create account
        </Button>

        <ul className="grid gap-1.5 rounded-lg bg-cream-deep/70 p-3 text-2xs text-muted">
          {[
            'Free to use — no payment details required',
            'Your demo data stays in this browser',
            'Skip onboarding and set preferences later',
          ].map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <Check className="h-3 w-3 shrink-0 text-forest" aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </form>

      <p className="mt-4 flex items-start gap-1.5 text-2xs leading-relaxed text-muted-light">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
        ReWear is a university software engineering project. Accounts created in demo mode are stored
        locally and are not verified identities.
      </p>
    </AuthShell>
  );
}
