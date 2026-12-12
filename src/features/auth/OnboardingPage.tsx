import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CloudSun,
  Loader2,
  Palette,
  Shirt,
  Sparkles,
  Sprout,
  Sun,
} from 'lucide-react';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Chip, Field, Select } from '@/components/forms/Field';
import { ProgressBar } from '@/components/common/States';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { userService } from '@/services/user.service';
import { CLOTHING_CATEGORIES, STYLE_PREFERENCES, type ClothingCategory, type StylePreference } from '@/types';
import { cn, toggleInArray } from '@/lib/utils';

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

const CLIMATES = [
  'Hot & humid',
  'Warm & dry',
  'Mild & temperate',
  'Cold winters',
  'Rainy season',
  'Not specified',
];

const STEPS = [
  { id: 'categories', title: 'What do you wear most?', icon: Shirt },
  { id: 'styles', title: 'How would you describe your style?', icon: Palette },
  { id: 'interests', title: 'What matters to you?', icon: Sprout },
  { id: 'climate', title: 'What is your climate like?', icon: CloudSun },
];

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { success, error: toastError } = useToast();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<ClothingCategory[]>(
    user?.preferences.preferredCategories ?? [],
  );
  const [styles, setStyles] = useState<StylePreference[]>(user?.preferences.preferredStyles ?? []);
  const [interests, setInterests] = useState<string[]>(user?.preferences.sustainabilityInterests ?? []);
  const [fashionInterests, setFashionInterests] = useState<string[]>(
    user?.preferences.fashionInterests ?? [],
  );
  const [climate, setClimate] = useState(user?.preferences.climate || 'Hot & humid');

  const progress = ((step + 1) / STEPS.length) * 100;

  const persist = async (complete: boolean) => {
    if (!user) return;
    setSaving(true);
    try {
      await userService.updatePreferences({
        preferredCategories: categories,
        preferredStyles: styles,
        sustainabilityInterests: interests,
        fashionInterests,
        climate,
        onboardingComplete: true,
      });
      setUser({
        ...user,
        preferences: {
          ...user.preferences,
          preferredCategories: categories,
          preferredStyles: styles,
          sustainabilityInterests: interests,
          fashionInterests,
          climate,
          onboardingComplete: true,
        },
      });
      success(
        complete ? 'Preferences saved' : 'Onboarding skipped',
        complete
          ? 'You can change these any time in Profile & Settings.'
          : 'You can set your preferences later in Profile & Settings.',
      );
      navigate('/app', { replace: true });
    } catch {
      toastError('Could not save preferences', 'Your choices were not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const current = STEPS[step];

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-line bg-white">
        <div className="public-container flex h-16 items-center justify-between">
          <Logo to="/app" />
          <Button variant="ghost" size="sm" onClick={() => void persist(false)} disabled={saving}>
            Skip for now
          </Button>
        </div>
      </header>

      <div className="public-container max-w-3xl py-10 sm:py-14">
        <div className="mb-8">
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span className="font-medium">
              Step {step + 1} of {STEPS.length}
            </span>
            <span>{Math.round(progress)}% complete</span>
          </div>
          <ProgressBar value={progress} label="Onboarding progress" />
        </div>

        <div className="surface p-6 sm:p-9">
          <div className="mb-6 flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage text-forest" aria-hidden>
              <current.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="eyebrow mb-1">Personalise ReWear</p>
              <h1 className="font-serif text-2xl leading-tight">{current.title}</h1>
              <p className="mt-1 text-[0.875rem] leading-relaxed text-muted">
                All of this is optional and can be changed later in Profile & Settings.
              </p>
            </div>
          </div>

          {step === 0 && (
            <fieldset>
              <legend className="mb-3 text-[0.8125rem] font-medium">
                Preferred clothing categories
              </legend>
              <div className="flex flex-wrap gap-2">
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
              <p className="mt-3 text-xs text-muted">
                These help ReWear prioritise which categories to suggest first. Nothing is hidden from
                you either way.
              </p>
            </fieldset>
          )}

          {step === 1 && (
            <>
              <fieldset>
                <legend className="mb-3 text-[0.8125rem] font-medium">Preferred styles</legend>
                <div className="flex flex-wrap gap-2">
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
              </fieldset>
              <fieldset className="mt-6">
                <legend className="mb-3 text-[0.8125rem] font-medium">Interests</legend>
                <div className="flex flex-wrap gap-2">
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
              </fieldset>
            </>
          )}

          {step === 2 && (
            <fieldset>
              <legend className="mb-3 text-[0.8125rem] font-medium">Sustainability interests</legend>
              <div className="flex flex-wrap gap-2">
                {SUSTAINABILITY_INTERESTS.map((interest) => (
                  <Chip
                    key={interest}
                    active={interests.includes(interest)}
                    onClick={() => setInterests((current) => toggleInArray(current, interest))}
                  >
                    {interests.includes(interest) && <Check className="h-3 w-3" aria-hidden />}
                    {interest}
                  </Chip>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">
                Selecting these only affects what ReWear highlights — every feature stays available.
              </p>
            </fieldset>
          )}

          {step === 3 && (
            <Field
              label="Climate or weather preference"
              htmlFor="climate"
              hint="Used to bias outfit recommendations toward appropriate layers."
            >
              <Select id="climate" value={climate} onChange={(event) => setClimate(event.target.value)}>
                {CLIMATES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {[
                  { icon: Sun, label: 'Hot', note: 'Breathable layers, fewer jackets' },
                  { icon: CloudSun, label: 'Mixed', note: 'Layer-friendly recommendations' },
                ].map((hint) => (
                  <div key={hint.label} className="flex items-start gap-2 rounded-xl border border-line bg-cream/60 p-3">
                    <hint.icon className="mt-0.5 h-4 w-4 text-forest" aria-hidden />
                    <div>
                      <p className="text-[0.8125rem] font-medium">{hint.label}</p>
                      <p className="text-2xs text-muted">{hint.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Field>
          )}

          <div className="mt-8 flex flex-col-reverse items-stretch gap-2.5 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="ghost"
              onClick={() => setStep((value) => Math.max(0, value - 1))}
              disabled={step === 0 || saving}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back
            </Button>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Badge tone="neutral" className="hidden sm:inline-flex">
                <Sparkles className="h-3 w-3" aria-hidden />
                Optional
              </Badge>
              {step < STEPS.length - 1 ? (
                <Button onClick={() => setStep((value) => value + 1)} size="md">
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              ) : (
                <Button onClick={() => void persist(true)} loading={saving} loadingLabel="Saving…" size="md">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
                  Finish setup
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2">
          {STEPS.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(index)}
              aria-label={`Go to step ${index + 1}: ${item.title}`}
              aria-current={index === step ? 'step' : undefined}
              className={cn(
                'h-1.5 rounded-full transition-all duration-300',
                index === step ? 'w-6 bg-forest' : 'w-1.5 bg-line-strong hover:bg-forest-300',
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
