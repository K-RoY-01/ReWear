import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  Eye,
  Info,
  Layers,
  Loader2,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Field, Textarea } from '@/components/forms/Field';
import { ImageUpload } from '@/components/forms/ImageUpload';
import { ErrorState } from '@/components/common/States';
import { useToast } from '@/contexts/ToastContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { clothingAnalysisService } from '@/services/clothing-analysis.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { config } from '@/constants/config';
import { saveDraft } from './draft';

const EXAMPLE_CATEGORIES = [
  { label: 'Shirts', image: 'oxfordShirt' },
  { label: 'Jackets', image: 'denimJacket' },
  { label: 'Dresses', image: 'floralDress' },
  { label: 'Trousers', image: 'blackTrousers' },
  { label: 'Shoes', image: 'whiteSneakers' },
  { label: 'Bags', image: 'toteBag' },
] as const;

const STAGES = [
  'Reading the image',
  'Identifying garment category and colour',
  'Assessing visible condition',
  'Choosing a lifecycle recommendation',
];

export default function AnalyzerPage() {
  const navigate = useNavigate();
  const { error: toastError } = useToast();
  const { isDemo } = useDemoMode();

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [description, setDescription] = useState('');
  const [stage, setStage] = useState(0);

  /*
   * "Re-analyze" on a wardrobe item arrives here as ?item=<id>. The photo is already stored with the
   * item, so it is loaded and pre-filled — asking someone to find the same photo on their disk again
   * is the kind of friction that stops features being used. The upload control stays available, so
   * the photo can still be replaced with a better shot.
   */
  const [params] = useSearchParams();
  const reuseItemId = params.get('item') ?? '';
  const reuseQuery = useQuery({
    queryKey: ['wardrobe', 'analyzer-prefill', reuseItemId],
    queryFn: () => wardrobeService.get(reuseItemId),
    enabled: Boolean(reuseItemId) && !imageUrl,
    retry: false,
  });

  useEffect(() => {
    const item = reuseQuery.data;
    if (!item?.imageUrl || imageUrl) return;
    setImageUrl(item.imageUrl);
    setImageName(item.name);
    if (!description && item.notes) setDescription(item.notes);
    // Deliberately not depending on `description`: filling it once is enough, and a later edit by
    // the user must not be overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reuseQuery.data, imageUrl]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!imageUrl) throw new Error('Add a photo before analysing.');
      // Advances the visible processing stages while the request is in flight.
      const timer = setInterval(() => setStage((value) => Math.min(value + 1, STAGES.length - 1)), 620);
      try {
        return await clothingAnalysisService.analyze({
          imageUrl,
          imageName,
          description: description.trim() || undefined,
        });
      } finally {
        clearInterval(timer);
      }
    },
    onSuccess: (response) => {
      saveDraft({
        itemId: reuseItemId || undefined,
        imageUrl: imageUrl!,
        imageName,
        description: description.trim() || undefined,
        analysis: response.analysis,
        engine: response.engine ?? response.analysis.engineLabel,
        source: response.source,
        createdAt: new Date().toISOString(),
      });
      navigate('/app/analyzer/result');
    },
    onError: (error) => {
      setStage(0);
      toastError(
        'Analysis could not be completed',
        error instanceof Error ? error.message : 'Please try again with a different photo.',
      );
    },
  });

  const reset = () => {
    setImageUrl(null);
    setImageName('');
    setDescription('');
    setStage(0);
  };

  if (mutation.isPending) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="surface p-6 text-center sm:p-9">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-sage text-forest" aria-hidden>
            <Loader2 className="h-7 w-7 animate-spin" />
          </span>
          <h1 className="mt-5 font-serif text-2xl">Analysing your garment</h1>
          <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">
            {isDemo
              ? 'Running the sample heuristic engine — this is demo output, not a live AI model.'
              : 'Sending the photo to the secure backend analysis endpoint.'}
          </p>

          <ol className="mx-auto mt-6 max-w-sm space-y-2.5 text-left" aria-live="polite">
            {STAGES.map((label, index) => {
              const done = index < stage;
              const active = index === stage;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-[0.8125rem] transition-colors ${
                    done
                      ? 'border-forest-200 bg-forest-50 text-forest-800'
                      : active
                        ? 'border-forest-200 bg-white text-ink'
                        : 'border-line bg-white/60 text-muted'
                  }`}
                >
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                      done ? 'bg-forest text-white' : active ? 'bg-forest-100 text-forest' : 'bg-cream-deep text-muted'
                    }`}
                    aria-hidden
                  >
                    {done ? <Check className="h-3 w-3" /> : active ? <Loader2 className="h-3 w-3 animate-spin" /> : index + 1}
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>

          <p className="mt-6 text-2xs text-muted-light">This usually takes a few seconds.</p>
        </div>
      </div>
    );
  }

  if (mutation.isError) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <ErrorState
          title="We could not analyse that photo"
          description={
            mutation.error instanceof Error
              ? mutation.error.message
              : 'Something went wrong while processing the image. You can try again or analyse a different photo.'
          }
          onRetry={() => {
            mutation.reset();
            setStage(0);
          }}
        />
        <div className="mt-4 text-center">
          <Button variant="ghost" onClick={reset}>
            Choose a different photo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Clothing Analyzer' }]}
        eyebrow="AI feature 01"
        title="Give Every Clothing Item a Second Chance"
        description="Upload a photo and ReWear returns a structured lifecycle report: what the garment is, how it looks, and what to do with it next. You review and confirm everything before it reaches your wardrobe."
        actions={
          <Badge tone={isDemo ? 'peach' : 'forest'} size="md">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {isDemo ? 'Sample engine (demo)' : 'Backend AI service'}
          </Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="p-4 sm:p-6">
          {reuseItemId && (
            <p className="mb-3 flex items-start gap-1.5 rounded-xl border border-forest-200 bg-forest-50 px-3 py-2 text-2xs leading-relaxed text-forest-800">
              <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              {reuseQuery.isLoading
                ? 'Loading the photo saved with this wardrobe item…'
                : reuseQuery.isError
                  ? 'That wardrobe item could not be loaded — choose a photo below.'
                  : `Using the photo saved with ${reuseQuery.data?.name ?? 'this item'}. Replace it below if you have a clearer one.`}
            </p>
          )}
          <ImageUpload
            value={imageUrl}
            onChange={(url, fileName) => {
              setImageUrl(url);
              setImageName(fileName ?? '');
              if (!url) setImageName('');
            }}
            size="lg"
            label="Clothing photo"
            aspect="portrait"
            hint="Drag and drop, or browse. JPG, PNG, WebP or AVIF · up to 6 MB."
          />

          <div className="mt-4">
            <Field
              label="Description"
              htmlFor="analyzer-description"
              optionalLabel="optional but improves accuracy"
              hint="Mention fabric, fit, damage or how long you have had it — the analysis uses your words as context."
            >
              <Textarea
                id="analyzer-description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="e.g. White cotton shirt, worn weekly for two years. The collar is starting to yellow and one button thread looks loose."
                maxLength={500}
              />
            </Field>
            <p className="mt-1 text-right text-2xs text-muted-light">{description.length}/500</p>
          </div>

          <div className="mt-4 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-1.5 text-2xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              Photos are processed through {config.cloudinary.enabled ? 'Cloudinary' : 'this browser'} — no
              API keys are exposed to the frontend.
            </p>
            <div className="flex gap-2">
              {imageUrl && (
                <Button variant="ghost" onClick={reset}>
                  Clear
                </Button>
              )}
              <Button
                onClick={() => {
                  if (!imageUrl) {
                    toastError('Add a photo first', 'Choose or drop an image of the garment to analyse.');
                    return;
                  }
                  setStage(0);
                  mutation.mutate();
                }}
                disabled={!imageUrl}
                size="lg"
              >
                <ScanLine className="h-4 w-4" aria-hidden />
                Analyze clothing
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <h2 className="font-serif text-[1.0625rem]">What the analysis returns</h2>
            <ul className="mt-3 space-y-2.5">
              {[
                { icon: Eye, label: 'Identification', detail: 'Category, colour, pattern, style and likely material' },
                { icon: ShieldAlert, label: 'Condition observations', detail: 'Visible issues, each with a confidence value' },
                { icon: Wrench, label: 'Lifecycle recommendation', detail: 'Reuse, repair, donate, exchange, resell, upcycle or recycle' },
                { icon: Layers, label: 'Editable result', detail: 'Correct anything before saving to your wardrobe' },
              ].map((row) => (
                <li key={row.label} className="flex gap-2.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sage text-forest" aria-hidden>
                    <row.icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[0.8125rem] font-medium text-ink">{row.label}</p>
                    <p className="text-xs leading-relaxed text-muted">{row.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="font-serif text-[1.0625rem]">What it cannot tell you</h2>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-muted">
              <li>• Exact fibre composition — check the care label.</li>
              <li>• Hidden damage inside seams or linings.</li>
              <li>• The garment's true age or repair history.</li>
              <li>• Whether it fits, feels comfortable, or suits you.</li>
            </ul>
            <p className="mt-3 rounded-lg bg-cream px-2.5 py-2 text-2xs leading-relaxed text-muted">
              The analyzer describes what is visible and recommends an action. The decision to keep,
              mend or pass something on is always yours.
            </p>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="font-serif text-[1.0625rem]">Works well with</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {EXAMPLE_CATEGORIES.map((example) => (
                <Badge key={example.label} tone="neutral" size="md">
                  {example.label}
                </Badge>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Flat lays, hanger shots and folded garments all work. Avoid heavy filters, dark
              backgrounds and photos where the garment is partly out of frame.
            </p>
            <ButtonLink to="/app/wardrobe" variant="ghost" size="sm" className="mt-3">
              See saved analyses in your wardrobe
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </ButtonLink>
          </Card>
        </div>
      </div>
    </div>
  );
}
