import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Filter,
  Info,
  Leaf,
  Loader2,
  RefreshCw,
  Search,
  Shirt,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge, LifecycleBadge } from '@/components/common/Badge';
import { EmptyState, ErrorState, SkeletonGrid } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Chip, Field, Select, Toggle, Textarea } from '@/components/forms/Field';
import { OutfitCard } from '@/components/outfits/OutfitCard';
import { useToast } from '@/contexts/ToastContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { outfitService } from '@/services/outfit.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import { cn, toggleInArray } from '@/lib/utils';
import {
  CLOTHING_CATEGORIES,
  COLOR_FAMILIES,
  COLOR_PREFERENCES,
  OCCASIONS,
  STYLE_PREFERENCES,
  WEATHER_OPTIONS,
  type ClothingCategory,
  type ColorFamily,
  hasDeparted,
  type ColorPreference,
  type Occasion,
  type OutfitPreferences,
  type OutfitRecommendation,
  type StylePreference,
  type WeatherPreference,
} from '@/types';

const DEFAULT_PREFERENCES: OutfitPreferences = {
  occasion: 'Casual',
  style: 'Minimal',
  weather: 'Hot',
  colorPreference: 'Neutral',
  comfortPriority: true,
  useUnderusedItems: true,
  avoidColors: [],
  itemIds: [],
  notes: '',
};

/**
 * Fallback copy when the API reports a sample result without naming its engine.
 * Mirrors the label the server sends so the two can never disagree in tone.
 */
const SAMPLE_ENGINE_LABEL =
  'Sample heuristic engine — demo data, not a live AI model';

export default function OutfitRecommenderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const { isDemo } = useDemoMode();

  const [preferences, setPreferences] = useState<OutfitPreferences>(DEFAULT_PREFERENCES);
  const [results, setResults] = useState<OutfitRecommendation[] | null>(null);
  const [rejected, setRejected] = useState<string[]>([]);
  /**
   * Set when the server answered with sample data instead of the live model.
   * The API labels every such response; it would be dishonest not to show it.
   */
  const [sampleEngine, setSampleEngine] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'All' | ClothingCategory>('All');
  const [colorFilter, setColorFilter] = useState<'All' | ColorFamily>('All');
  const [itemSearch, setItemSearch] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const wardrobeQuery = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const wardrobe = wardrobeQuery.data ?? [];

  const eligibleItems = useMemo(
    () =>
      wardrobe.filter(
        (item) =>
          !hasDeparted(item.lifeCycleStatus) && !preferences.avoidColors.includes(item.colorFamily),
      ),
    [wardrobe, preferences.avoidColors],
  );

  const filteredItems = useMemo(
    () =>
      eligibleItems.filter((item) => {
        if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
        if (colorFilter !== 'All' && item.colorFamily !== colorFilter) return false;
        if (
          itemSearch.trim() &&
          ![item.name, item.color, item.category, item.brand ?? '']
            .join(' ')
            .toLowerCase()
            .includes(itemSearch.trim().toLowerCase())
        )
          return false;
        return true;
      }),
    [eligibleItems, categoryFilter, colorFilter, itemSearch],
  );

  const itemsById = useMemo(
    () => new Map(wardrobe.map((item) => [item.id, item])),
    [wardrobe],
  );

  const generateMutation = useMutation({
    mutationFn: () => outfitService.recommend(preferences),
    onSuccess: (response) => {
      setResults(response.outfits);
      setRejected(response.rejectedItemIds);
      setSampleEngine(response.source === 'demo' ? (response.engine ?? SAMPLE_ENGINE_LABEL) : null);
      setSavedIds([]);
      if (response.outfits.length === 0) {
        toastError(
          'No combination found',
          'Try selecting more items, relaxing your filters, or choosing different preferences.',
        );
      }
    },
    onError: (error) =>
      toastError(
        'Could not generate outfits',
        error instanceof Error ? error.message : 'Please try again.',
      ),
  });

  const saveMutation = useMutation({
    mutationFn: (recommendation: OutfitRecommendation) =>
      outfitService.save(recommendation, preferences),
    onSuccess: (outfit, recommendation) => {
      setSavedIds((current) => [...current, recommendation.id]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.outfits.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sustainability.all });
      success('Outfit saved', `“${outfit.name}” is now in your Saved Outfits.`);
    },
    onError: (error) =>
      toastError('Could not save the outfit', error instanceof Error ? error.message : 'Try again.'),
  });

  const selectedCount = preferences.itemIds.length;
  const update = (patch: Partial<OutfitPreferences>) =>
    setPreferences((current) => ({ ...current, ...patch }));

  const toggleItem = (id: string) =>
    update({ itemIds: toggleInArray(preferences.itemIds, id) });

  const selectAllEligible = () => update({ itemIds: filteredItems.map((item) => item.id) });

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'Outfit Recommender' }]}
        eyebrow="AI feature 02"
        title="Style More. Buy Less."
        description="Discover fresh outfit combinations using the clothes you already own. Set your preferences, choose items (or let ReWear choose), and generate."
        actions={
          <Badge tone={isDemo ? 'peach' : 'forest'} size="md">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {isDemo ? 'Sample recommender (demo)' : 'Backend AI service'}
          </Badge>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        {/* ------------------------------------------------------------ preferences */}
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-serif text-[1.0625rem]">
              <Filter className="h-4 w-4 text-forest" aria-hidden />
              Preferences
            </h2>

            <div className="space-y-4">
              <Field label="Occasion" htmlFor="occasion">
                <Select
                  id="occasion"
                  value={preferences.occasion}
                  onChange={(event) => update({ occasion: event.target.value as Occasion })}
                >
                  {OCCASIONS.map((occasion) => (
                    <option key={occasion} value={occasion}>
                      {occasion}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Style preference" htmlFor="style-pref">
                <Select
                  id="style-pref"
                  value={preferences.style}
                  onChange={(event) => update({ style: event.target.value as StylePreference })}
                >
                  {STYLE_PREFERENCES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Weather" htmlFor="weather">
                  <Select
                    id="weather"
                    value={preferences.weather}
                    onChange={(event) => update({ weather: event.target.value as WeatherPreference })}
                  >
                    {WEATHER_OPTIONS.map((weather) => (
                      <option key={weather} value={weather}>
                        {weather}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Colour preference" htmlFor="color-pref">
                  <Select
                    id="color-pref"
                    value={preferences.colorPreference}
                    onChange={(event) =>
                      update({ colorPreference: event.target.value as ColorPreference })
                    }
                  >
                    {COLOR_PREFERENCES.map((colour) => (
                      <option key={colour} value={colour}>
                        {colour}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="space-y-3 rounded-xl border border-line bg-cream/50 p-3">
                <Toggle
                  checked={preferences.comfortPriority}
                  onChange={(checked) => update({ comfortPriority: checked })}
                  label="Prioritise comfort"
                  description="Bias toward relaxed fabrics and simpler silhouettes."
                />
                <Toggle
                  checked={preferences.useUnderusedItems}
                  onChange={(checked) => update({ useUnderusedItems: checked })}
                  label="Use less frequently worn items"
                  description="Favour pieces with low wear counts to put them back in rotation."
                />
              </div>

              <div>
                <span className="field-label">Avoid specific colours</span>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_FAMILIES.map((colour) => (
                    <Chip
                      key={colour}
                      active={preferences.avoidColors.includes(colour)}
                      onClick={() =>
                        update({ avoidColors: toggleInArray(preferences.avoidColors, colour) })
                      }
                    >
                      {preferences.avoidColors.includes(colour) && <X className="h-3 w-3" aria-hidden />}
                      {colour}
                    </Chip>
                  ))}
                </div>
              </div>

              <Field label="Additional notes" htmlFor="outfit-notes" optionalLabel="optional">
                <Textarea
                  id="outfit-notes"
                  rows={2}
                  value={preferences.notes ?? ''}
                  onChange={(event) => update({ notes: event.target.value })}
                  placeholder="e.g. Needs to work for a long day on campus"
                  maxLength={200}
                />
              </Field>
            </div>

            <div className="mt-4 border-t border-line pt-4">
              <Button
                fullWidth
                size="lg"
                onClick={() => generateMutation.mutate()}
                loading={generateMutation.isPending}
                loadingLabel="Composing outfits…"
                disabled={eligibleItems.length < 2}
              >
                <Wand2 className="h-4 w-4" aria-hidden />
                {results ? 'Regenerate outfit' : 'Generate outfit'}
              </Button>
              {eligibleItems.length < 2 && (
                <p className="mt-2 text-center text-2xs text-muted">
                  You need at least two wearable items in your wardrobe.{' '}
                  <ButtonLink to="/app/wardrobe/add" variant="ghost" size="sm" className="h-auto px-1">
                    Add items
                  </ButtonLink>
                </p>
              )}
              {selectedCount > 0 && (
                <p className="mt-2 flex items-center justify-center gap-1.5 text-2xs text-forest-800">
                  <Check className="h-3 w-3" aria-hidden />
                  Every outfit will include your {selectedCount} selected item
                  {selectedCount === 1 ? '' : 's'}
                </p>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <p className="flex items-start gap-2 text-2xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
              {isDemo
                ? 'Demo mode uses a rule-based recommender over your real wardrobe data. It never invents garments — every item shown exists in your wardrobe.'
                : 'Recommendations come from the backend AI endpoint. Every returned item id is validated against your wardrobe before it is displayed.'}
            </p>
          </Card>
        </div>

        {/* ---------------------------------------------------------------- items */}
        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-serif text-[1.0625rem]">
                <Shirt className="h-4 w-4 text-forest" aria-hidden />
                Your wardrobe
                <Badge tone="neutral">
                  {selectedCount > 0 ? `${selectedCount} selected` : 'all eligible'}
                </Badge>
              </h2>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => update({ itemIds: [] })}
                  disabled={selectedCount === 0}
                >
                  Clear
                </Button>
                <Button variant="outline" size="sm" onClick={selectAllEligible} disabled={!filteredItems.length}>
                  Select all eligible
                </Button>
              </div>
            </div>

            <div className="mb-3 grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
              <div>
                <label htmlFor="item-search" className="sr-only">
                  Search wardrobe items
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input
                    id="item-search"
                    value={itemSearch}
                    onChange={(event) => setItemSearch(event.target.value)}
                    placeholder="Search items…"
                    className="h-10 w-full rounded-xl border border-line-strong bg-white pl-9 pr-3 text-sm placeholder:text-muted-light focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                  />
                </div>
              </div>
              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value as 'All' | ClothingCategory)}
                className="h-10"
              >
                <option value="All">All categories</option>
                {CLOTHING_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by colour"
                value={colorFilter}
                onChange={(event) => setColorFilter(event.target.value as 'All' | ColorFamily)}
                className="h-10"
              >
                <option value="All">All colours</option>
                {COLOR_FAMILIES.map((colour) => (
                  <option key={colour} value={colour}>
                    {colour}
                  </option>
                ))}
              </Select>
            </div>

            {wardrobeQuery.isLoading ? (
              <SkeletonGrid count={6} className="grid-cols-3 lg:grid-cols-3 xl:grid-cols-3" />
            ) : wardrobe.length === 0 ? (
              <EmptyState
                compact
                icon={<Shirt className="h-5 w-5" />}
                title="Your wardrobe is empty"
                description="Add garments before asking ReWear to build outfits."
                action={{ label: 'Add an item', to: '/app/wardrobe/add' }}
              />
            ) : filteredItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line-strong p-5 text-center text-[0.8125rem] text-muted">
                No items match those filters.
              </p>
            ) : (
              <div className="grid max-h-[26rem] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                {filteredItems.map((item) => {
                  const selected = preferences.itemIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      aria-pressed={selected}
                      className={cn(
                        'group relative overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-1',
                        selected
                          ? 'border-forest ring-2 ring-forest-200'
                          : 'border-line hover:border-forest-200',
                      )}
                    >
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.name}
                        wrapperClassName="aspect-square w-full"
                      />
                      <span
                        aria-hidden
                        className={cn(
                          'absolute right-1.5 top-1.5 grid h-4.5 w-4.5 place-items-center rounded-full border-2',
                          selected ? 'border-forest bg-forest text-white' : 'border-white bg-white/80',
                        )}
                      >
                        {selected && (
                          <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="none" aria-hidden>
                            <path d="M3.5 8.5l2.8 2.8 6-6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <span className="block bg-white px-1.5 py-1">
                        <span className="block truncate text-[0.625rem] font-medium text-ink">{item.name}</span>
                        <span className="block truncate text-[0.5625rem] text-muted">
                          {item.category} · {item.wearCount}×
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {rejected.length > 0 && (
              <p className="mt-2 rounded-lg bg-[#FBF3E2] px-2.5 py-1.5 text-2xs text-[#8A6316]">
                {rejected.length} returned item{rejected.length === 1 ? '' : 's'} were not in your
                wardrobe and have been excluded from the results.
              </p>
            )}
          </Card>

        </div>
      </div>

      <div className="mt-6">
        {/* ------------------------------------------------------------ results */}
        <div>
          {generateMutation.isPending ? (
            <Card className="p-6 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-forest" aria-hidden />
              <p className="mt-3 text-[0.875rem] font-medium">Composing outfits from your wardrobe…</p>
              <p className="mt-1 text-xs text-muted">
                {isDemo
                  ? 'Running the sample recommender — demo output, not a live AI model.'
                  : 'Waiting for the backend recommendation service.'}
              </p>
            </Card>
          ) : generateMutation.isError ? (
            <ErrorState
              compact
              title="Outfit generation failed"
              description="We could not build a recommendation this time. Try again, or adjust your preferences."
              onRetry={() => generateMutation.mutate()}
            />
          ) : results === null ? (
            <Card className="p-6 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-sage text-forest" aria-hidden>
                <Sparkles className="h-5 w-5" />
              </span>
              <h3 className="mt-3 font-serif text-lg">Ready when you are</h3>
              <p className="mx-auto mt-1.5 max-w-sm text-[0.8125rem] leading-relaxed text-muted">
                Choose your occasion, style and weather, then generate. You will get multiple outfit
                options built only from what you own.
              </p>
            </Card>
          ) : results.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No combination available"
              description="Nothing in your selection could be combined into a complete outfit. Try selecting more items or choosing a different occasion."
              action={{ label: 'Select all eligible items', onClick: selectAllEligible }}
              secondaryAction={{ label: 'Add more clothing', to: '/app/wardrobe/add' }}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg">
                  {results.length} outfit{results.length === 1 ? '' : 's'} for {preferences.occasion}
                </h2>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => generateMutation.mutate()}
                  loading={generateMutation.isPending}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  Try another combination
                </Button>
              </div>

              {(isDemo || sampleEngine) && (
                <p className="flex items-start gap-1.5 rounded-lg border border-peach-200 bg-peach-100/50 px-2.5 py-2 text-2xs leading-relaxed text-[#8B5B3E]">
                  <Leaf className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                  {isDemo
                    ? "Generated by ReWear's sample rule-based recommender (demo data), using your real wardrobe items."
                    : `${sampleEngine}. These combinations were built from your real wardrobe items.`}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {results.map((recommendation) => {
                  const items = recommendation.itemIds
                    .map((id) => itemsById.get(id))
                    .filter((item): item is NonNullable<typeof item> => Boolean(item));
                  if (items.length < 2) return null;
                  const saved = savedIds.includes(recommendation.id);

                  return (
                    <div key={recommendation.id} className="flex flex-col gap-2">
                      <OutfitCard
                        outfit={{
                          id: recommendation.id,
                          ownerId: '',
                          name: recommendation.name,
                          itemIds: recommendation.itemIds,
                          occasion: recommendation.occasion,
                          style: recommendation.style,
                          description: recommendation.description,
                          stylingTips: recommendation.stylingTips,
                          sustainabilityReason: recommendation.sustainabilityReason,
                          savedAt: new Date().toISOString(),
                          preferences,
                          source: isDemo ? 'demo' : 'backend',
                        }}
                        items={items}
                        onOpen={() => navigate(`/app/outfits/${recommendation.id}`, {
                          state: { recommendation, preferences },
                        })}
                      />
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          fullWidth
                          variant={saved ? 'subtle' : 'primary'}
                          disabled={saved}
                          loading={saveMutation.isPending && saveMutation.variables?.id === recommendation.id}
                          onClick={() => saveMutation.mutate(recommendation)}
                        >
                          {saved ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden />
                              Saved
                            </>
                          ) : (
                            <>Save outfit</>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            navigate(`/app/outfits/${recommendation.id}`, {
                              state: { recommendation, preferences },
                            })
                          }
                        >
                          Replace item
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {recommendation.itemIds.map((id) => {
                          const item = itemsById.get(id);
                          return item ? (
                            <Badge key={id} tone="neutral">
                              {item.name}
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
                <p className="text-2xs text-muted">
                  Saved outfits appear in{' '}
                  <ButtonLink to="/app/saved-outfits" variant="ghost" size="sm" className="h-auto px-1">
                    Saved Outfits
                  </ButtonLink>
                </p>
                <ButtonLink to="/app/saved-outfits" variant="outline" size="sm">
                  View saved outfits
                </ButtonLink>
              </div>
            </div>
          )}

          {results && results.length > 0 && (
            <p className="flex items-center gap-1.5 text-2xs leading-relaxed text-muted-light">
              <LifecycleBadge action="Reuse" />
              Every item in these outfits is already yours — nothing new was purchased to build them.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
