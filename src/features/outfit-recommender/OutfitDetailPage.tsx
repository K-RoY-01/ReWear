import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Info,
  Leaf,
  RefreshCw,
  Save,
  Shirt,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { ConfirmDialog, Modal } from '@/components/common/Modal';
import { EmptyState, ErrorState, PageLoader } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { useToast } from '@/contexts/ToastContext';
import { outfitService } from '@/services/outfit.service';
import { asWardrobeItem } from '@/services/outfit.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import type { Outfit, OutfitPreferences, OutfitRecommendation } from '@/types';
import { formatDate } from '@/lib/utils';
import { SLOT_LABELS, slotOf } from '@/lib/outfit-slots';

interface LocationState {
  recommendation?: OutfitRecommendation;
  preferences?: OutfitPreferences;
}

export default function OutfitDetailPage() {
  const { outfitId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { success, error: toastError, info } = useToast();

  const state = (location.state as LocationState | null) ?? null;
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [localRecommendation, setLocalRecommendation] = useState<OutfitRecommendation | null>(
    state?.recommendation ?? null,
  );
  const [isSaved, setIsSaved] = useState(false);

  const savedQuery = useQuery({
    queryKey: queryKeys.outfits.list,
    queryFn: () => outfitService.listSaved(),
  });

  const wardrobeQuery = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const savedOutfit: Outfit | undefined = (savedQuery.data ?? []).find((outfit) => outfit.id === outfitId);
  const wardrobe = wardrobeQuery.data ?? [];

  /*
   * An opened recommendation can contain a garment that is not in the wardrobe (the analyzer's
   * "preview outfits with this item"). It travels with the preferences, so the detail page can render
   * it instead of silently showing a two-piece outfit that claims to have three.
   */
  const previewItems = useMemo(
    () => (state?.preferences?.extraItems ?? []).map((candidate) => asWardrobeItem(candidate)),
    [state],
  );
  const itemsById = useMemo(
    () => new Map([...previewItems, ...wardrobe].map((item) => [item.id, item])),
    [previewItems, wardrobe],
  );

  const outfit: Outfit | OutfitRecommendation | undefined = localRecommendation ?? savedOutfit;
  const preferences = (savedOutfit?.preferences ?? state?.preferences) ?? null;

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!localRecommendation || !preferences) throw new Error('Nothing to save.');
      return outfitService.save(localRecommendation, preferences);
    },
    onSuccess: (saved) => {
      setIsSaved(true);
      void queryClient.invalidateQueries({ queryKey: queryKeys.outfits.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sustainability.all });
      success('Outfit saved', `“${saved.name}” is now in Saved Outfits.`);
    },
    onError: () => toastError('Could not save the outfit', 'Please try again.'),
  });

  const removeMutation = useMutation({
    mutationFn: () => outfitService.remove(outfitId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.outfits.all });
      setRemoveOpen(false);
      success('Outfit removed', 'It is no longer in your saved outfits.');
      navigate('/app/saved-outfits');
    },
    onError: () => toastError('Could not remove the outfit', 'Please try again.'),
  });

  if (savedQuery.isLoading && !localRecommendation) return <PageLoader label="Loading outfit…" />;

  if (!outfit) {
    return (
      <EmptyState
        icon={<Sparkles className="h-6 w-6" />}
        title="Outfit not found"
        description="This outfit is not in your saved collection. Generate a new combination to get started."
        action={{ label: 'Generate an outfit', to: '/app/outfits' }}
        secondaryAction={{ label: 'View saved outfits', to: '/app/saved-outfits' }}
      />
    );
  }

  const items = outfit.itemIds
    .map((id) => itemsById.get(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const isRecommendation = Boolean(localRecommendation);
  const includesPreview = Boolean(outfit?.itemIds.some((id) => id.startsWith('pending:')));
  const saveable = isRecommendation && !isSaved && !includesPreview;

  /*
   * Swapping is a same-slot operation. The dialog used to list the whole wardrobe under a promise of
   * "this slot", so a pair of trousers could be replaced by a jacket — and the outfit ended up with
   * two jackets and no bottom half. Only garments that fit the vacated slot are offered.
   */
  const replacingItem = replacingId ? itemsById.get(replacingId) : undefined;
  const replacingSlot = replacingItem ? slotOf(replacingItem.category) : undefined;
  const swapCandidates = replacingSlot
    ? wardrobe.filter(
        (candidate) => !outfit?.itemIds.includes(candidate.id) && slotOf(candidate.category) === replacingSlot,
      )
    : [];

  const replaceItem = (newItemId: string) => {
    if (!localRecommendation || !replacingId) return;
    const next: OutfitRecommendation = {
      ...localRecommendation,
      itemIds: localRecommendation.itemIds.map((id) => (id === replacingId ? newItemId : id)),
    };
    setLocalRecommendation(next);
    setReplaceOpen(false);
    setReplacingId(null);
    info('Item swapped', 'The outfit preview has been updated with your chosen item.');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: isRecommendation ? 'Outfit Recommender' : 'Saved Outfits', to: isRecommendation ? '/app/outfits' : '/app/saved-outfits' },
          { label: outfit.name },
        ]}
        title={outfit.name}
        description={`${outfit.occasion} · ${outfit.style}`}
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back
            </Button>
            {saveable && (
              <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
                <Save className="h-4 w-4" aria-hidden />
                Save outfit
              </Button>
            )}
            {includesPreview && (
              <p className="rounded-lg bg-cream px-2.5 py-1.5 text-2xs leading-relaxed text-muted">
                This look includes a garment that is not in your wardrobe yet. Save the garment
                first, then the outfit.
              </p>
            )}
            {!isRecommendation && savedOutfit && (
              <Button variant="outline" onClick={() => setRemoveOpen(true)} className="text-[#B4453A]">
                <Trash2 className="h-4 w-4" aria-hidden />
                Remove
              </Button>
            )}
          </>
        }
      >
        {isRecommendation && (
          <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-peach-200 bg-peach-100/50 px-2.5 py-2 text-2xs leading-relaxed text-[#8B5B3E]">
            <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            This is an unsaved recommendation. Save it to keep it in your collection.
          </p>
        )}
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        {/* visual composition */}
        <Card className="overflow-hidden">
          <div className="grid grid-cols-2 gap-px bg-cream-deep">
            {items.map((item, index) => (
              <div key={item.id} className={items.length === 3 && index === 0 ? 'col-span-2' : ''}>
                <SafeImage
                  src={item.imageUrl}
                  alt={item.name}
                  wrapperClassName={items.length === 3 && index === 0 ? 'aspect-[2/1] w-full' : 'aspect-square w-full'}
                />
              </div>
            ))}
          </div>
          <div className="p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="forest">{outfit.occasion}</Badge>
              <Badge tone="neutral">{outfit.style}</Badge>
              <Badge tone="sage">{items.length} items</Badge>
              {!isRecommendation && savedOutfit && (
                <Badge tone="neutral">Saved {formatDate(savedOutfit.savedAt)}</Badge>
              )}
            </div>
            <p className="mt-3 text-[0.875rem] leading-relaxed text-ink-soft">{outfit.description}</p>
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-forest-50 p-3 text-[0.8125rem] leading-relaxed text-forest-800">
              <Leaf className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {outfit.sustainabilityReason}
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          {/* items */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 font-serif text-[1.0625rem]">
              <Shirt className="h-4 w-4 text-forest" aria-hidden />
              Items in this outfit
            </h2>
            <ul className="space-y-2">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border border-line bg-white p-2"
                >
                  <Link to={`/app/wardrobe/${item.id}`} className="shrink-0 focus-ring">
                    <SafeImage src={item.imageUrl} alt={item.name} wrapperClassName="h-14 w-12 rounded-lg" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/app/wardrobe/${item.id}`}
                      className="block truncate text-[0.8125rem] font-medium hover:text-forest focus-ring"
                    >
                      {item.name}
                    </Link>
                    <p className="truncate text-2xs text-muted">
                      {item.category} · {item.condition} · {item.wearCount} wears
                    </p>
                  </div>
                  {isRecommendation && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setReplacingId(item.id);
                        setReplaceOpen(true);
                      }}
                    >
                      Replace
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {/* styling tips */}
          <Card className="p-4">
            <h2 className="mb-2.5 font-serif text-[1.0625rem]">Styling suggestions</h2>
            <ul className="space-y-2">
              {outfit.stylingTips.map((tip, index) => (
                <li key={index} className="flex gap-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-sage text-[0.5625rem] font-semibold text-forest" aria-hidden>
                    {index + 1}
                  </span>
                  {tip}
                </li>
              ))}
            </ul>
          </Card>

          {/* actions */}
          <Card className="p-4">
            <div className="flex flex-wrap gap-2">
              {saveable && (
                <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
                  <Save className="h-4 w-4" aria-hidden />
                  Save outfit
                </Button>
              )}
              {isSaved && (
                <ButtonLink to="/app/saved-outfits" variant="subtle">
                  <Check className="h-4 w-4" aria-hidden />
                  View saved outfits
                </ButtonLink>
              )}
              <ButtonLink to="/app/outfits" variant="outline">
                <RefreshCw className="h-4 w-4" aria-hidden />
                Generate another
              </ButtonLink>
              <ButtonLink to="/app/wardrobe" variant="ghost">
                Open wardrobe
              </ButtonLink>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={replaceOpen}
        onClose={() => setReplaceOpen(false)}
        title="Replace an item"
        description="Choose another garment from your wardrobe for this slot."
        size="lg"
      >
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {swapCandidates
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => replaceItem(item.id)}
                className="group overflow-hidden rounded-xl border border-line text-left transition-colors hover:border-forest-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
              >
                <SafeImage src={item.imageUrl} alt={item.name} wrapperClassName="aspect-square w-full" />
                <span className="block px-1.5 py-1">
                  <span className="block truncate text-[0.625rem] font-medium">{item.name}</span>
                  <span className="block truncate text-[0.5625rem] text-muted">{item.category}</span>
                </span>
              </button>
            ))}
        </div>
        {swapCandidates.length === 0 && (
          <p className="rounded-xl border border-dashed border-line-strong p-5 text-center text-[0.8125rem] text-muted">
            There is no other {replacingSlot ? SLOT_LABELS[replacingSlot] : 'piece'} in your wardrobe to swap in.
          </p>
        )}
      </Modal>

      <ConfirmDialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={() => removeMutation.mutate()}
        loading={removeMutation.isPending}
        title="Remove this saved outfit?"
        description="The outfit will be deleted from your collection. Your wardrobe items are not affected."
        confirmLabel="Remove outfit"
      />

      {savedQuery.isError && (
        <div className="mt-4">
          <ErrorState
            compact
            description="We could not refresh your saved outfits."
            onRetry={() => void savedQuery.refetch()}
          />
        </div>
      )}
    </div>
  );
}
