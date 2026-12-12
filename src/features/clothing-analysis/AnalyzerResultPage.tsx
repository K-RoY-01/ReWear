import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Shirt,
  Sparkles,
  Check,
  CheckCircle2,
  Info,
  Pencil,
  RefreshCw,
  Save,
  ShieldAlert,
  ShoppingBag,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge, ConditionBadge, LifecycleBadge } from '@/components/common/Badge';
import { EmptyState, ProgressBar } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Field, Input, Select } from '@/components/forms/Field';
import { useToast } from '@/contexts/ToastContext';
import { analysisReviewSchema, type AnalysisReviewValues } from '@/lib/validation';
import { clothingAnalysisService } from '@/services/clothing-analysis.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import { clearDraft, readDraft, saveDraft, type AnalyzerDraft } from './draft';
import { formatDateTime, percent } from '@/lib/utils';
import {
  CLOTHING_CATEGORIES,
  COLOR_FAMILIES,
  CONDITIONS,
  PATTERNS,
  STYLE_TAGS,
  type ClothingAnalysis,
} from '@/types';

const CONFIDENCE_FIELDS: { key: string; label: string }[] = [
  { key: 'category', label: 'Category' },
  { key: 'color', label: 'Colour' },
  { key: 'pattern', label: 'Pattern' },
  { key: 'material', label: 'Material' },
  { key: 'condition', label: 'Condition' },
];

const SEVERITY_TONE = {
  none: 'neutral',
  minor: 'sage',
  moderate: 'warning',
  notable: 'danger',
} as const;

/**
 * A readable default name for the wardrobe entry.
 *
 * The analysis may confess that it could not read the photo ("Unclear from
 * image"), which is honest but makes a terrible product name. Only confident
 * attributes are used, and the user can always overwrite the field.
 */
const SINGULAR: Record<string, string> = {
  Tops: 'top',
  Shirts: 'shirt',
  Trousers: 'pair of trousers',
  Dresses: 'dress',
  Jackets: 'jacket',
  Shoes: 'pair of shoes',
  Bags: 'bag',
  Accessories: 'accessory',
  Others: 'clothing item',
};

function defaultItemName(analysis: { color?: string; category?: string }): string {
  const confidentColor = analysis.color && !/unclear|unknown/i.test(analysis.color) ? analysis.color : '';
  const category = SINGULAR[analysis.category ?? 'Others'] ?? 'clothing item';
  const name = `${confidentColor} ${category}`.trim();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export default function AnalyzerResultPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError, info } = useToast();

  const [draft, setDraft] = useState<AnalyzerDraft | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [itemName, setItemName] = useState('');
  const [savedItemId, setSavedItemId] = useState<string | null>(null);

  useEffect(() => {
    const stored = readDraft();
    setDraft(stored);
    if (stored) {
      setItemName(defaultItemName(stored.analysis));
    }
  }, []);

  const analysis = draft?.analysis;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AnalysisReviewValues>({
    resolver: zodResolver(analysisReviewSchema),
    values: analysis
      ? {
          category: analysis.category,
          color: analysis.color,
          colorFamily: analysis.colorFamily,
          pattern: analysis.pattern,
          style: analysis.style,
          material: analysis.material,
          condition: analysis.condition,
        }
      : undefined,
  });

  const updateAnalysis = (patch: Partial<ClothingAnalysis>) => {
    if (!draft) return;
    const next: AnalyzerDraft = { ...draft, analysis: { ...draft.analysis, ...patch } };
    setDraft(next);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: AnalysisReviewValues) => {
      if (!draft) throw new Error('No analysis to save.');
      const edited: ClothingAnalysis = {
        ...draft.analysis,
        ...values,
      };
      const name = itemName.trim() || defaultItemName(edited);

      /*
       * Re-analysing an item that is already in the wardrobe must update it. Creating a new item
       * would leave the wardrobe with two copies of the same garment — the one you just re-analysed
       * and the one you started from.
       */
      if (draft.itemId) {
        await wardrobeService.update(draft.itemId, {
          name,
          category: edited.category,
          color: edited.color,
          colorFamily: edited.colorFamily,
          pattern: edited.pattern,
          style: [edited.style],
          material: edited.material,
          condition: edited.condition,
          notes: draft.description,
        });
        await clothingAnalysisService.saveAnalysis(draft.itemId, edited);
        const updated = await wardrobeService.get(draft.itemId);
        if (!updated) throw new Error('The item was updated but could not be reloaded.');
        return updated;
      }

      const item = await wardrobeService.create({
        name,
        category: edited.category,
        color: edited.color,
        colorFamily: edited.colorFamily,
        pattern: edited.pattern,
        style: [edited.style],
        material: edited.material,
        condition: edited.condition,
        imageUrl: draft.imageUrl,
        analysis: edited,
        notes: draft.description,
      });
      await clothingAnalysisService.saveAnalysis(item.id, edited);
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.wardrobe.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sustainability.all });
      setSavedItemId(item.id);
      clearDraft();
      success(
        draft?.itemId ? 'Analysis updated' : 'Saved to your wardrobe',
        draft?.itemId
          ? `${item.name} now carries the new analysis — its wardrobe entry was updated, not duplicated.`
          : `${item.name} is now available for outfit recommendations.`,
      );
    },
    onError: (error) =>
      toastError(
        'Could not save the analysis',
        error instanceof Error ? error.message : 'Please try again.',
      ),
  });

  const relevantMarketplaceHref = useMemo(() => {
    if (!analysis) return '/app/marketplace';
    const map: Record<string, string> = {
      Donate: 'Donation',
      Resell: 'Sale',
      Exchange: 'Exchange',
      Repair: 'Repair',
      Upcycle: 'Repair',
    };
    const type = map[analysis.recommendation];
    return type ? `/app/marketplace?type=${encodeURIComponent(type)}` : '/app/marketplace';
  }, [analysis]);

  if (!draft || !analysis) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-6 w-6" />}
        title="No analysis to display"
        description="Analysis results are kept for the current session only. Run a new analysis to see a lifecycle report."
        action={{ label: 'Analyze a garment', to: '/app/analyzer' }}
        secondaryAction={{ label: 'Back to wardrobe', to: '/app/wardrobe' }}
      />
    );
  }

  if (savedItemId) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card className="p-6 text-center sm:p-9">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-forest text-white" aria-hidden>
            <CheckCircle2 className="h-7 w-7" />
          </span>
          <h1 className="mt-4 font-serif text-2xl">Saved to your wardrobe</h1>
          <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">
            The reviewed analysis is attached to the item and the garment is now available in the
            outfit recommender.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <ButtonLink to={`/app/wardrobe/${savedItemId}`}>
              View item
              <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
            <Button
              variant="outline"
              onClick={() => {
                setSavedItemId(null);
                setConfirmed(false);
                navigate('/app/analyzer');
              }}
            >
              Analyze another item
            </Button>
            <ButtonLink to="/app/outfits" variant="ghost">
              Build an outfit
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: 'Clothing Analyzer', to: '/app/analyzer' },
          { label: 'Result' },
        ]}
        title="Lifecycle analysis report"
        description="Review every field below. Nothing is saved until you confirm — correct anything the analysis got wrong."
        actions={
          <Button variant="ghost" onClick={() => navigate('/app/analyzer')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Analyze another
          </Button>
        }
      >
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone={draft.source === 'demo' ? 'peach' : 'forest'} size="md">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {draft.source === 'demo' ? 'Demo sample result' : 'Backend AI result'}
          </Badge>
          <span className="text-2xs text-muted">{draft.engine}</span>
        </div>
      </PageHeader>

      {draft.source === 'demo' && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-peach-200 bg-peach-100/50 p-3.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5334]" aria-hidden />
          <p className="text-[0.8125rem] leading-relaxed text-[#8B5B3E]">
            <strong className="font-semibold">This result came from ReWear's sample engine.</strong> No
            live AI model was called. The structure, fields and review flow match what the real backend
            endpoint returns, so you can test the full journey.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-4">
          <div className="surface overflow-hidden">
            <SafeImage src={draft.imageUrl} alt="Analysed garment" wrapperClassName="aspect-[4/5] w-full" />
            <div className="p-3.5">
              <p className="text-2xs uppercase tracking-[0.12em] text-muted-light">Analysed</p>
              <p className="mt-0.5 text-[0.8125rem] font-medium">{formatDateTime(analysis.analysedAt)}</p>
              {draft.description && (
                <p className="mt-2 rounded-lg bg-cream px-2.5 py-2 text-xs leading-relaxed text-muted">
                  “{draft.description}”
                </p>
              )}
            </div>
          </div>

          <Card className="p-4">
            <h2 className="mb-2.5 font-serif text-[1.0625rem]">Model confidence</h2>
            <ul className="space-y-2">
              {CONFIDENCE_FIELDS.map((field) => {
                const value = analysis.confidence[field.key] ?? 0;
                return (
                  <li key={field.key}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-muted">{field.label}</span>
                      <span className="font-medium tabular-nums text-ink">{percent(value, 1)}%</span>
                    </div>
                    <ProgressBar
                      value={value * 100}
                      className="mt-1"
                      label={`${field.label} confidence`}
                      tone={value < 0.5 ? 'peach' : 'forest'}
                    />
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-2xs leading-relaxed text-muted">
              Low confidence means the field is an appearance-based guess — check it against the care
              label and your own knowledge of the garment.
            </p>
          </Card>
        </div>

        <div className="space-y-5">
          {/* recommendation */}
          <Card className="overflow-hidden">
            <div className="border-b border-line bg-forest-50/60 p-4 sm:p-5">
              <p className="eyebrow mb-2">Recommendation</p>
              <div className="flex flex-wrap items-center gap-2">
                <LifecycleBadge action={analysis.recommendation} size="md" />
                <ConditionBadge condition={analysis.condition} size="md" />
              </div>
              <p className="mt-3 text-[0.8745rem] leading-relaxed text-ink-soft">{analysis.explanation}</p>
              {analysis.alternativeActions.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-2xs font-medium text-muted">Alternatives:</span>
                  {analysis.alternativeActions.map((action) => (
                    <Badge key={action} tone="neutral">
                      {action}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5">
              <h2 className="mb-3 font-serif text-[1.0625rem]">Condition observations</h2>
              <ul className="space-y-2">
                {analysis.observations.map((observation) => (
                  <li
                    key={observation.label}
                    className="rounded-xl border border-line bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[0.8125rem] font-medium text-ink">{observation.label}</p>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={SEVERITY_TONE[observation.severity]}>{observation.severity}</Badge>
                        <span className="text-2xs text-muted-light">{percent(observation.confidence, 1)}%</span>
                      </div>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{observation.detail}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-cream px-2.5 py-2 text-2xs leading-relaxed text-muted">
                <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                Observations describe what is visible in the photo only. Hidden fabric composition,
                exact age and structural damage inside seams cannot be verified from an image.
              </p>
            </div>
          </Card>

          {/* attributes */}
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-serif text-[1.0625rem]">Garment attributes</h2>
              {!editing && (
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  Edit details
                </Button>
              )}
            </div>

            {editing ? (
              <form
                onSubmit={handleSubmit((values) => {
                  updateAnalysis(values);
                  setEditing(false);
                  info('Details updated', 'Your corrections will be saved with the item.');
                })}
                className="space-y-3.5"
              >
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="Category" htmlFor="res-category" error={errors.category?.message}>
                    <Select id="res-category" {...register('category')}>
                      {CLOTHING_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Condition" htmlFor="res-condition" error={errors.condition?.message}>
                    <Select id="res-condition" {...register('condition')}>
                      {CONDITIONS.map((condition) => (
                        <option key={condition} value={condition}>
                          {condition}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Colour" htmlFor="res-color" error={errors.color?.message}>
                    <Input id="res-color" {...register('color')} />
                  </Field>
                  <Field label="Colour family" htmlFor="res-color-family" error={errors.colorFamily?.message}>
                    <Select id="res-color-family" {...register('colorFamily')}>
                      {COLOR_FAMILIES.map((colour) => (
                        <option key={colour} value={colour}>
                          {colour}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Pattern" htmlFor="res-pattern" error={errors.pattern?.message}>
                    <Select id="res-pattern" {...register('pattern')}>
                      {PATTERNS.map((pattern) => (
                        <option key={pattern} value={pattern}>
                          {pattern}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Style" htmlFor="res-style" error={errors.style?.message}>
                    <Select id="res-style" {...register('style')}>
                      {STYLE_TAGS.map((style) => (
                        <option key={style} value={style}>
                          {style}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label="Material"
                    htmlFor="res-material"
                    error={errors.material?.message}
                    hint="Check the care label if you can."
                    className="sm:col-span-2"
                  >
                    <Input id="res-material" {...register('material')} />
                  </Field>
                </div>
                <div className="flex justify-end gap-2 border-t border-line pt-3">
                  <Button variant="ghost" onClick={() => reset()}>
                    <X className="h-4 w-4" aria-hidden />
                    Discard changes
                  </Button>
                  <Button type="submit">
                    <Check className="h-4 w-4" aria-hidden />
                    Apply corrections
                  </Button>
                </div>
              </form>
            ) : (
              <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[
                  ['Category', analysis.category],
                  ['Colour', analysis.color],
                  ['Colour family', analysis.colorFamily],
                  ['Pattern', analysis.pattern],
                  ['Style', analysis.style],
                  ['Material', analysis.material],
                  ['Condition', analysis.condition],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-line bg-cream/50 p-2.5">
                    <dt className="text-2xs text-muted">{label}</dt>
                    <dd className="mt-0.5 text-[0.8125rem] font-medium leading-snug text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Card>

          {/* confirm & save */}
          <Card className="p-4 sm:p-5">
            <h2 className="font-serif text-[1.0625rem]">Review and save</h2>
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted">
              Confirm the details above are correct, give the item a name, then save it to your
              wardrobe.
            </p>

            <div className="mt-3.5 rounded-xl border border-forest-200 bg-forest-50 p-3">
              <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-forest-900">
                <Shirt className="h-3.5 w-3.5" aria-hidden />
                Not sure about this one?
              </p>
              <p className="mt-1 text-2xs leading-relaxed text-forest-800">
                Preview outfits that combine this garment with what you already own — before you
                decide to keep it. Nothing is added to your wardrobe by looking.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => {
                  // The draft is already in session storage; the recommender picks it up from there.
                  saveDraft({ ...draft, imageName: itemName || draft.imageName });
                  navigate('/app/outfits?preview=1');
                }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Preview outfits with this item
              </Button>
            </div>

            <div className="mt-3.5">
              <Field label="Item name" htmlFor="item-name" hint="This is how the garment appears in your wardrobe and outfits.">
                <Input
                  id="item-name"
                  value={itemName}
                  onChange={(event) => setItemName(event.target.value)}
                  placeholder="e.g. White Oxford Shirt"
                  maxLength={80}
                />
              </Field>
            </div>

            <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-cream/60 p-3">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-forest"
              />
              <span className="text-[0.8125rem] leading-relaxed text-ink-soft">
                I have reviewed these results and corrected anything that was wrong.
              </span>
            </label>

            <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap">
              <Button
                onClick={() => {
                  if (!confirmed) {
                    toastError(
                      'Please confirm first',
                      'Review the fields and tick the confirmation box before saving.',
                    );
                    return;
                  }
                  handleSubmit(
                    (values) => saveMutation.mutate(values),
                    (invalidFields) => {
                      // A rejected validation used to do nothing at all: no toast, no visible
                      // message, because the field errors only render inside the edit form. Open
                      // the form and say what is wrong instead of leaving the button looking dead.
                      const first = Object.values(invalidFields)[0];
                      setEditing(true);
                      toastError(
                        'Check the analysis before saving',
                        first?.message ?? 'Some details need a correction first.',
                      );
                    },
                  )();
                }}
                loading={saveMutation.isPending}
                loadingLabel="Saving to wardrobe…"
              >
                <Save className="h-4 w-4" aria-hidden />
                {draft?.itemId ? 'Update this item' : 'Save to wardrobe'}
              </Button>
              <Button variant="outline" onClick={() => navigate('/app/analyzer')}>
                <RefreshCw className="h-4 w-4" aria-hidden />
                Analyze another item
              </Button>
              <ButtonLink to={relevantMarketplaceHref} variant="ghost">
                <ShoppingBag className="h-4 w-4" aria-hidden />
                Marketplace options
              </ButtonLink>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
