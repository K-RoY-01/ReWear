import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  KeyRound,
  LogOut,
  Save,
  Shield,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Avatar } from '@/components/common/Avatar';
import { ConfirmDialog } from '@/components/common/Modal';
import { Tabs } from '@/components/common/Tabs';
import { Field, Input, Select, Textarea, Toggle, Chip } from '@/components/forms/Field';
import { ImageUpload } from '@/components/forms/ImageUpload';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { userService } from '@/services/user.service';
import { exportDb } from '@/services/demo/db';
import {
  passwordChangeSchema,
  profileSchema,
  type PasswordChangeValues,
  type ProfileValues,
} from '@/lib/validation';
import { cn, toggleInArray } from '@/lib/utils';
import { CLOTHING_CATEGORIES, STYLE_PREFERENCES, type ClothingCategory, type StylePreference } from '@/types';

const FASHION_INTERESTS = [
  'Sustainable fabrics',
  'Capsule wardrobes',
  'Second-hand first',
  'Local tailoring',
  'Vintage',
  'Handloom',
  'Repair & mending',
  'Minimalism',
];

const SUSTAINABILITY_INTERESTS = [
  'Repair & mending',
  'Donations',
  'Exchange',
  'Upcycling',
  'Textile recycling',
  'Resale',
  'Buying less',
];

const CLIMATES = ['Hot & humid', 'Warm & dry', 'Mild & temperate', 'Cold winters', 'Rainy season', 'Not specified'];

export default function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, setUser, refreshUser, signOut } = useAuth();
  const { isDemo, resetDemoData } = useDemoMode();
  const { success, error: toastError, info } = useToast();

  const [tab, setTab] = useState('profile');
  const [avatar, setAvatar] = useState<string | null>(user?.avatarUrl ?? null);
  const [categories, setCategories] = useState<ClothingCategory[]>(
    user?.preferences.preferredCategories ?? [],
  );
  const [styles, setStyles] = useState<StylePreference[]>(user?.preferences.preferredStyles ?? []);
  const [fashionInterests, setFashionInterests] = useState<string[]>(user?.preferences.fashionInterests ?? []);
  const [sustainabilityInterests, setSustainabilityInterests] = useState<string[]>(
    user?.preferences.sustainabilityInterests ?? [],
  );
  const [climate, setClimate] = useState(user?.preferences.climate ?? 'Hot & humid');
  const [notifications, setNotifications] = useState(
    user?.preferences.notifications ?? {
      requests: true,
      listings: true,
      sustainability: true,
      productUpdates: false,
      emailDigest: false,
    },
  );
  const [resetOpen, setResetOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      location: user?.location ?? '',
      bio: user?.bio ?? '',
    },
  });

  const passwordForm = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const profileMutation = useMutation({
    mutationFn: (values: ProfileValues) =>
      userService.updateProfile({ ...values, avatarUrl: avatar ?? undefined }),
    onSuccess: (updated) => {
      setUser(updated);
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      success('Profile saved', 'Your details have been updated.');
    },
    /*
     * The old handler replaced every reason with "Please try again." — so an email the server refused
     * looked exactly like a field that was saved and then reverted.
     */
    onError: (error) =>
      toastError(
        'Could not save your profile',
        error instanceof Error && error.message ? error.message : 'Please try again.',
      ),
  });

  const preferencesMutation = useMutation({
    mutationFn: () =>
      userService.updatePreferences({
        preferredCategories: categories,
        preferredStyles: styles,
        fashionInterests,
        sustainabilityInterests,
        climate,
        onboardingComplete: true,
      }),
    onSuccess: async () => {
      await refreshUser();
      success('Preferences saved', 'Your fashion and sustainability preferences have been updated.');
    },
    onError: () => toastError('Could not save preferences', 'Please try again.'),
  });

  const notificationsMutation = useMutation({
    mutationFn: () => userService.updateNotificationPreferences(notifications),
    onSuccess: async () => {
      await refreshUser();
      success('Notification preferences saved');
    },
    onError: () => toastError('Could not save notification preferences', 'Please try again.'),
  });

  const passwordMutation = useMutation({
    mutationFn: () => userService.changePassword(),
    onSuccess: () => {
      passwordForm.reset();
      success(
        'Password updated',
        isDemo ? 'Demo mode: no credential store exists, so nothing was persisted.' : 'Your password has been changed.',
      );
    },
    onError: () => toastError('Could not change your password', 'Please try again.'),
  });

  if (!user) return null;

  const handleExport = () => {
    if (!isDemo) {
      info('Export unavailable', 'Data export is only available in demo mode.');
      return;
    }
    const blob = new Blob([exportDb()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rewear-demo-data-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    success('Demo data exported', 'A JSON file has been downloaded.');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Profile & Settings' }]}
        title="Profile & Settings"
        description="Manage your details, fashion preferences, notifications and demo data."
        actions={
          <Button variant="outline" onClick={() => setLogoutOpen(true)}>
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </Button>
        }
      />

      <div className="mb-5">
        <Tabs
          items={[
            { value: 'profile', label: 'Profile' },
            { value: 'preferences', label: 'Preferences' },
            { value: 'notifications', label: 'Notifications' },
            { value: 'security', label: 'Security' },
            { value: 'data', label: 'Demo data' },
          ]}
          value={tab}
          onChange={setTab}
          ariaLabel="Settings sections"
        />
      </div>

      {tab === 'profile' && (
        <div className="grid gap-5 lg:grid-cols-[0.7fr_1.3fr]">
          <Card className="p-5">
            <div className="flex flex-col items-center text-center">
              <Avatar name={user.name} src={avatar ?? user.avatarUrl} size="xl" />
              <p className="mt-3 font-serif text-lg leading-tight">{user.name}</p>
              <p className="text-xs text-muted">{user.email}</p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                <Badge tone="sage">{user.location}</Badge>
                {isDemo && <Badge tone="peach">Demo account</Badge>}
              </div>
              <p className="mt-2 text-2xs text-muted-light">
                Member since {new Date(user.joinedAt).getFullYear()}
              </p>
            </div>
            <div className="mt-5 border-t border-line pt-4">
              <ImageUpload
                value={avatar}
                onChange={setAvatar}
                label="Profile photo"
                aspect="square"
                hint="Square images work best. JPG, PNG, WebP or AVIF."
              />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-1 flex items-center gap-2 font-serif text-[1.125rem]">
              <UserRound className="h-4 w-4 text-forest" aria-hidden />
              Personal details
            </h2>
            <p className="mb-4 text-xs text-muted">
              These details are only used inside ReWear and are never sold or shared.
            </p>

            <form
              onSubmit={profileForm.handleSubmit((values) => profileMutation.mutate(values))}
              noValidate
              className="space-y-3.5"
            >
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="Full name" htmlFor="profile-name" required error={profileForm.formState.errors.name?.message}>
                  <Input
                    id="profile-name"
                    invalid={Boolean(profileForm.formState.errors.name)}
                    {...profileForm.register('name')}
                  />
                </Field>
                <Field label="Email address" htmlFor="profile-email" required error={profileForm.formState.errors.email?.message}>
                  <Input
                    id="profile-email"
                    type="email"
                    invalid={Boolean(profileForm.formState.errors.email)}
                    {...profileForm.register('email')}
                  />
                </Field>
              </div>

              <Field label="Location" htmlFor="profile-location" required error={profileForm.formState.errors.location?.message}>
                <Input
                  id="profile-location"
                  placeholder="City, country"
                  invalid={Boolean(profileForm.formState.errors.location)}
                  {...profileForm.register('location')}
                />
              </Field>

              <Field
                label="Bio"
                htmlFor="profile-bio"
                optionalLabel="optional"
                error={profileForm.formState.errors.bio?.message}
                hint="A short line about your approach to clothing."
              >
                <Textarea id="profile-bio" rows={3} maxLength={240} {...profileForm.register('bio')} />
              </Field>

              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <Button type="button" variant="ghost" onClick={() => profileForm.reset()}>
                  Reset
                </Button>
                <Button type="submit" loading={profileMutation.isPending}>
                  <Save className="h-4 w-4" aria-hidden />
                  Save profile
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {tab === 'preferences' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="font-serif text-[1.125rem]">Fashion preferences</h2>
            <p className="mt-0.5 text-xs text-muted">
              These shape which items and outfits ReWear highlights first. Nothing is hidden from you.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <span className="field-label">Preferred clothing categories</span>
                <div className="flex flex-wrap gap-1.5">
                  {CLOTHING_CATEGORIES.map((category) => (
                    <Chip
                      key={category}
                      active={categories.includes(category)}
                      onClick={() => setCategories((current) => toggleInArray(current, category))}
                    >
                      {categories.includes(category) && <Check className="h-3 w-3" aria-hidden />}
                      {category}
                    </Chip>
                  ))}
                </div>
              </div>

              <div>
                <span className="field-label">Preferred styles</span>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_PREFERENCES.map((style) => (
                    <Chip
                      key={style}
                      active={styles.includes(style)}
                      onClick={() => setStyles((current) => toggleInArray(current, style))}
                    >
                      {styles.includes(style) && <Check className="h-3 w-3" aria-hidden />}
                      {style}
                    </Chip>
                  ))}
                </div>
              </div>

              <div>
                <span className="field-label">Fashion interests</span>
                <div className="flex flex-wrap gap-1.5">
                  {FASHION_INTERESTS.map((interest) => (
                    <Chip
                      key={interest}
                      active={fashionInterests.includes(interest)}
                      onClick={() => setFashionInterests((current) => toggleInArray(current, interest))}
                    >
                      {interest}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-serif text-[1.125rem]">Sustainability & climate</h2>
            <p className="mt-0.5 text-xs text-muted">
              Used to bias outfit recommendations toward appropriate layers.
            </p>

            <div className="mt-4 space-y-4">
              <Field label="Climate" htmlFor="settings-climate">
                <Select id="settings-climate" value={climate} onChange={(event) => setClimate(event.target.value)}>
                  {CLIMATES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              </Field>

              <div>
                <span className="field-label">Sustainability interests</span>
                <div className="flex flex-wrap gap-1.5">
                  {SUSTAINABILITY_INTERESTS.map((interest) => (
                    <Chip
                      key={interest}
                      active={sustainabilityInterests.includes(interest)}
                      onClick={() =>
                        setSustainabilityInterests((current) => toggleInArray(current, interest))
                      }
                    >
                      {sustainabilityInterests.includes(interest) && <Check className="h-3 w-3" aria-hidden />}
                      {interest}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end border-t border-line pt-4">
              <Button onClick={() => preferencesMutation.mutate()} loading={preferencesMutation.isPending}>
                <Save className="h-4 w-4" aria-hidden />
                Save preferences
              </Button>
            </div>
          </Card>

          <Card className="p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-[1.125rem]">Re-run onboarding</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Walk through the four onboarding steps again if you would rather change everything at once.
                </p>
              </div>
              <ButtonLink to="/onboarding" variant="outline">
                <Sparkles className="h-4 w-4" aria-hidden />
                Open onboarding
              </ButtonLink>
            </div>
          </Card>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="font-serif text-[1.125rem]">In-app notifications</h2>
            <p className="mt-0.5 text-xs text-muted">
              Choose which ReWear events create a notification in your inbox.
            </p>
            <div className="mt-4 space-y-3.5">
              <Toggle
                checked={notifications.requests}
                onChange={(checked) => setNotifications({ ...notifications, requests: checked })}
                label="Marketplace requests"
                description="When someone requests your listing, or a request you sent is answered."
              />
              <Toggle
                checked={notifications.listings}
                onChange={(checked) => setNotifications({ ...notifications, listings: checked })}
                label="Listing updates"
                description="When a listing is published, completed or marked unavailable."
              />
              <Toggle
                checked={notifications.sustainability}
                onChange={(checked) => setNotifications({ ...notifications, sustainability: checked })}
                label="Sustainability milestones"
                description="When a repair or transaction is recorded in your activity log."
              />
              <Toggle
                checked={notifications.productUpdates}
                onChange={(checked) => setNotifications({ ...notifications, productUpdates: checked })}
                label="Product updates"
                description="Occasional news about new ReWear features."
              />
            </div>
            <div className="mt-5 flex justify-end border-t border-line pt-4">
              <Button onClick={() => notificationsMutation.mutate()} loading={notificationsMutation.isPending}>
                <Save className="h-4 w-4" aria-hidden />
                Save notification settings
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-serif text-[1.125rem]">Email</h2>
            <p className="mt-0.5 text-xs text-muted">
              {isDemo
                ? 'Email delivery is not connected in demo mode — these toggles record intent only.'
                : 'Choose whether ReWear emails you a digest.'}
            </p>
            <div className="mt-4">
              <Toggle
                checked={notifications.emailDigest}
                onChange={(checked) => setNotifications({ ...notifications, emailDigest: checked })}
                label="Weekly digest"
                description="A weekly summary of requests, circular activity and paused listings."
              />
            </div>
            <p className="mt-4 rounded-lg bg-cream px-2.5 py-2 text-2xs leading-relaxed text-muted">
              ReWear never sends marketing email to addresses created in demo mode.
            </p>
          </Card>
        </div>
      )}

      {tab === 'security' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-serif text-[1.125rem]">
              <KeyRound className="h-4 w-4 text-forest" aria-hidden />
              Change password
            </h2>
            {isDemo && (
              <p className="mt-2 rounded-lg border border-peach-200 bg-peach-100/60 px-2.5 py-2 text-2xs leading-relaxed text-[#8B5B3E]">
                Demo mode has no credential store. This form validates input and shows the production
                flow, but nothing is persisted or verified.
              </p>
            )}
            <form
              onSubmit={passwordForm.handleSubmit(() => passwordMutation.mutate())}
              noValidate
              className="mt-4 space-y-3.5"
            >
              <Field
                label="Current password"
                htmlFor="current-password"
                required
                error={passwordForm.formState.errors.currentPassword?.message}
              >
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  {...passwordForm.register('currentPassword')}
                />
              </Field>
              <Field
                label="New password"
                htmlFor="new-password"
                required
                error={passwordForm.formState.errors.newPassword?.message}
                hint="At least 8 characters with a letter and a number."
              >
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register('newPassword')}
                />
              </Field>
              <Field
                label="Confirm new password"
                htmlFor="confirm-new-password"
                required
                error={passwordForm.formState.errors.confirmPassword?.message}
              >
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register('confirmPassword')}
                />
              </Field>
              <div className="flex justify-end border-t border-line pt-4">
                <Button type="submit" loading={passwordMutation.isPending}>
                  <Shield className="h-4 w-4" aria-hidden />
                  Update password
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-4">
            <Card className="p-5">
              <h2 className="font-serif text-[1.125rem]">Session</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {isDemo
                  ? 'You are signed in to a local demo session. It is stored in this browser only and is not verified authentication.'
                  : 'You are signed in with a verified API session.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setLogoutOpen(true)}>
                  <LogOut className="h-4 w-4" aria-hidden />
                  Sign out
                </Button>
                <ButtonLink to="/app" variant="ghost">
                  Back to workspace
                </ButtonLink>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-serif text-[1.125rem]">
                <AlertTriangle className="h-4 w-4 text-[#B4453A]" aria-hidden />
                Account actions
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Account deletion is not available in the demo build. To start fresh, reset the demo data
                instead — this restores the sample workspace without removing your account.
              </p>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => setResetOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Reset demo data
              </Button>
            </Card>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-xl">
                <h2 className="flex items-center gap-2 font-serif text-[1.125rem]">
                  <Database className="h-4 w-4 text-forest" aria-hidden />
                  Demo data management
                </h2>
                <p className="mt-1 text-[0.875rem] leading-relaxed text-muted">
                  {isDemo
                    ? 'This workspace runs entirely in your browser on a seeded sample database. Your wardrobe, listings, requests, transactions, activity and notifications are stored in localStorage, so they survive a refresh.'
                    : 'You are connected to a backend API. Demo data management is not applicable, but you can still export a local snapshot if you switch to demo mode.'}
                </p>
              </div>
              <Badge tone={isDemo ? 'peach' : 'forest'} size="md">
                {isDemo ? 'Demo mode' : 'API mode'}
              </Badge>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-cream/60 p-3">
                <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-muted-light">
                  Storage key
                </p>
                <p className="mt-1 break-all font-mono text-2xs text-ink">rewear.demo.db.v1</p>
              </div>
              <div className="rounded-xl border border-line bg-cream/60 p-3">
                <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-muted-light">
                  Session key
                </p>
                <p className="mt-1 break-all font-mono text-2xs text-ink">rewear.demo.session.v1</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              <Button variant="outline" onClick={handleExport} disabled={!isDemo}>
                <Download className="h-4 w-4" aria-hidden />
                Export demo data
              </Button>
              <Button
                variant="danger"
                onClick={() => setResetOpen(true)}
                disabled={!isDemo}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                Reset demo data
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-serif text-[1.125rem]">What is seeded?</h2>
            <p className="mt-1 text-xs text-muted">
              Records created by the demo seed are labelled throughout the interface with a
              <Badge tone="peach" className="mx-1">
                Seeded demo
              </Badge>
              badge. Anything you create yourself is labelled as your own activity.
            </p>
            <ul className="mt-3 grid gap-1.5 text-[0.8125rem] text-ink-soft sm:grid-cols-2">
              {[
                'A 10-item sample wardrobe with two saved analyses',
                'Eight marketplace listings across four listing types',
                'Requests in pending and accepted states',
                'Two completed transactions (repair and exchange)',
                'Eleven sustainability activity records',
                'Six notifications including one unread',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="font-serif text-[1.125rem]">Connecting a real backend</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Set <code className="rounded bg-cream px-1 py-0.5 font-mono text-[0.6875rem]">VITE_API_BASE_URL</code> in
              your environment and restart the dev server. The service layer switches to the REST
              adapter automatically — the AI features then call{' '}
              <code className="rounded bg-cream px-1 py-0.5 font-mono text-[0.6875rem]">POST /api/ai/analyze-clothing</code>{' '}
              and{' '}
              <code className="rounded bg-cream px-1 py-0.5 font-mono text-[0.6875rem]">POST /api/ai/recommend-outfits</code>.
              No UI code changes are required.
            </p>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={async () => {
          await resetDemoData();
          setResetOpen(false);
          await refreshUser();
          navigate('/app');
        }}
        title="Reset all demo data?"
        description="Your wardrobe, listings, requests, transactions, activity and notifications will be replaced with the original sample data. Anything you added will be lost."
        confirmLabel="Reset demo data"
      />

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={async () => {
          await signOut();
          navigate('/login', { replace: true });
        }}
        tone="primary"
        title="Sign out of ReWear?"
        description={
          isDemo
            ? 'Your demo data stays saved in this browser, so you can sign back in and continue.'
            : 'You will need to sign in again to access your workspace.'
        }
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
      >
        <div className={cn('flex items-center gap-3 rounded-xl bg-cream p-3')}>
          <Avatar name={user.name} src={user.avatarUrl} size="md" />
          <div>
            <p className="text-[0.8125rem] font-medium">{user.name}</p>
            <p className="text-xs text-muted">{user.email}</p>
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
