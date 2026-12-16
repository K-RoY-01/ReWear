import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Heart,
  Info,
  Package,
  Pencil,
  Plus,
  ScanLine,
  Scissors,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Badge, ConditionBadge, LifecycleBadge, LifecycleStatusBadge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { ConfirmDialog, Modal } from '@/components/common/Modal';
import { ErrorState, PageLoader, ProgressBar } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Field, Input, Select, Textarea, Chip } from '@/components/forms/Field';
import { useToast } from '@/contexts/ToastContext';
import { wardrobeService } from '@/services/wardrobe.service';
import { outfitService } from '@/services/outfit.service';
import { queryKeys } from '@/lib/query-keys';
import { formatDate, formatDateTime, percent, relativeTime } from '@/lib/utils';
import {
  CLOTHING_CATEGORIES,
  COLOR_FAMILIES,
  CONDITIONS,
  DEPARTED_LIFE_CYCLE_STATUSES,
  PATTERNS,
  STYLE_TAGS,
  type ClothingItem,
} from '@/types';

export default function WardrobeItemPage() {
  const { itemId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError, info } = useToast();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [form, setForm] = useState<Partial<ClothingItem>>({});

  const itemQuery = useQuery({
    queryKey: queryKeys.wardrobe.detail(itemId),
    queryFn: () => wardrobeService.get(itemId),
  });

  const outfitsQuery = useQuery({
    queryKey: queryKeys.outfits.list,
    queryFn: () => outfitService.listSaved(),
  });

  const item = itemQuery.data;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.wardrobe.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.sustainability.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.outfits.all });
  };

  const wearMutation = useMutation({
    mutationFn: () => wardrobeService.recordWear(itemId),
    onSuccess: (updated) => {
      invalidate();
      success('Wear recorded', `${updated.name} is now at ${updated.wearCount} wears.`);
    },
    onError: () => toastError('Could not record the wear', 'Please try again.'),
  });

  const repairMutation = useMutation({
    mutationFn: () => wardrobeService.markForRepair(itemId),
    onSuccess: () => {
      invalidate();
      info('Marked for repair', 'The item is flagged for mending — no repair is recorded yet.');
    },
    onError: () => toastError('Could not update the item', 'Please try again.'),
  });

  const completeRepairMutation = useMutation({
    mutationFn: () => wardrobeService.completeRepair(itemId),
    onSuccess: () => {
      invalidate();
      success('Repair completed', 'A repair activity has been added to your sustainability log.');
    },
    onError: () => toastError('Could not complete the repair', 'Please try again.'),
  });

  const donateMutation = useMutation({
    mutationFn: () => wardrobeService.markDonated(itemId),
    onSuccess: () => {
      invalidate();
      setDonateOpen(false);
      success('Donation confirmed', 'A donation activity has been added to your sustainability log.');
    },
    onError: () => toastError('Could not confirm the donation', 'Please try again.'),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<ClothingItem>) => wardrobeService.update(itemId, patch),
    onSuccess: () => {
      invalidate();
      setEditOpen(false);
      success('Item updated', 'Your changes have been saved.');
    },
    onError: () => toastError('Could not save changes', 'Please try again.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => wardrobeService.remove(itemId),
    onSuccess: () => {
      invalidate();
      setDeleteOpen(false);
      success('Item deleted', 'The garment was removed from your wardrobe.');
      navigate('/app/wardrobe', { replace: true });
    },
    onError: () => toastError('Could not delete the item', 'Please try again.'),
  });

  if (itemQuery.isLoading) return <PageLoader label="Loading item…" />;

  if (itemQuery.isError || !item) {
    return (
      <ErrorState
        title="Item not found"
        description="This garment is not in your wardrobe, or it may have been deleted."
        onRetry={() => navigate('/app/wardrobe')}
      />
    );
  }

  const relatedOutfits = (outfitsQuery.data ?? []).filter((outfit) => outfit.itemIds.includes(item.id));
  const confidence = item.analysis?.confidence ?? {};
  /*
   * A garment that has been sold, swapped, donated or recycled keeps its row for history, but it is no
   * longer something the user owns: it cannot be worn, offered for donation or listed again.
   */
  const hasDeparted = DEPARTED_LIFE_CYCLE_STATUSES.includes(item.lifeCycleStatus);
  const donationBlocked = hasDeparted;
  const canCompleteRepair = item.lifeCycleStatus === 'Needs repair';

  const openEdit = () => {
    setForm({
      name: item.name,
      category: item.category,
      color: item.color,
      colorFamily: item.colorFamily,
      pattern: item.pattern,
      style: item.style,
      material: item.material,
      condition: item.condition,
      brand: item.brand,
      size: item.size,
      notes: item.notes,
    });
    setEditOpen(true);
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: 'My Wardrobe', to: '/app/wardrobe' },
          { label: item.name },
        ]}
        title={item.name}
        description={`${item.category} · ${item.color}${item.brand ? ` · ${item.brand}` : ''}`}
        actions={
          <>
            <ButtonLink to="/app/wardrobe" variant="ghost" size="md">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back
            </ButtonLink>
            <Button variant="outline" size="md" onClick={openEdit}>
              <Pencil className="h-4 w-4" aria-hidden />
              Edit item
            </Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        {/* ---------------------------------------------------------------- image */}
        <div className="space-y-4">
          <div className="surface overflow-hidden">
            <SafeImage src={item.imageUrl} alt={item.name} wrapperClassName="aspect-[4/5] w-full" />
            <div className="flex flex-wrap items-center gap-1.5 p-3.5">
              <LifecycleStatusBadge status={item.lifeCycleStatus} />
              <ConditionBadge condition={item.condition} />
              {item.analysis && (
                <Badge tone="forest">
                  <Sparkles className="h-3 w-3" aria-hidden />
                  Analysed
                </Badge>
              )}
            </div>
          </div>

          <Card className="p-4">
            <h2 className="mb-3 font-serif text-[1.0625rem]">Item details</h2>
            <dl className="space-y-2 text-[0.8125rem]">
              {[
                ['Category', item.category],
                ['Colour', `${item.color} (${item.colorFamily})`],
                ['Pattern', item.pattern],
                ['Style', item.style.join(', ')],
                ['Material', item.material ?? 'Not recorded'],
                ['Condition', item.condition],
                ['Brand', item.brand ?? 'Not recorded'],
                ['Size', item.size ?? 'Not recorded'],
                ['Wear count', `${item.wearCount} wears`],
                ['Last worn', item.lastWornAt ? formatDate(item.lastWornAt) : 'Not recorded'],
                ['Added', formatDate(item.addedAt)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-line pb-2 last:border-0 last:pb-0">
                  <dt className="shrink-0 text-muted">{label}</dt>
                  <dd className="text-right font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            {item.notes && (
              <p className="mt-3 rounded-lg bg-cream px-3 py-2 text-xs leading-relaxed text-muted">
                {item.notes}
              </p>
            )}
          </Card>
        </div>

        {/* --------------------------------------------------------------- panels */}
        <div className="space-y-5">
          {/* actions */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 font-serif text-[1.0625rem]">Actions</h2>
            <div className="flex flex-wrap gap-2">
              <Button
                size="md"
                variant="primary"
                onClick={() => wearMutation.mutate()}
                loading={wearMutation.isPending}
                disabled={hasDeparted}
              >
                <Check className="h-4 w-4" aria-hidden />
                Record a wear
              </Button>

              {canCompleteRepair ? (
                <Button
                  size="md"
                  variant="subtle"
                  onClick={() => completeRepairMutation.mutate()}
                  loading={completeRepairMutation.isPending}
                >
                  <Scissors className="h-4 w-4" aria-hidden />
                  Mark repair complete
                </Button>
              ) : (
                <Button
                  size="md"
                  variant="outline"
                  onClick={() => repairMutation.mutate()}
                  loading={repairMutation.isPending}
                  disabled={item.lifeCycleStatus === 'Donated'}
                >
                  <AlertTriangle className="h-4 w-4" aria-hidden />
                  Mark for repair
                </Button>
              )}

              <Button
                size="md"
                variant="outline"
                onClick={() => setDonateOpen(true)}
                disabled={donationBlocked}
              >
                <Heart className="h-4 w-4" aria-hidden />
                Prepare for donation
              </Button>

              <ButtonLink
                to={`/app/marketplace/new?itemId=${item.id}`}
                size="md"
                variant="outline"
                className={hasDeparted ? 'pointer-events-none opacity-50' : undefined}
                aria-disabled={hasDeparted}
              >
                <ShoppingBag className="h-4 w-4" aria-hidden />
                Create listing
              </ButtonLink>

              <Button size="md" variant="ghost" onClick={() => setDeleteOpen(true)} className="text-[#B4453A]">
                <Trash2 className="h-4 w-4" aria-hidden />
                Delete
              </Button>
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-2xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              Repair and donation actions only record an activity once you explicitly confirm the work
              actually happened.
            </p>
          </Card>

          {/* analysis */}
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-serif text-[1.0625rem]">Lifecycle analysis</h2>
              <ButtonLink to={`/app/analyzer?item=${itemId}`} variant="subtle" size="sm">
                <ScanLine className="h-3.5 w-3.5" aria-hidden />
                {item.analysis ? 'Re-analyze' : 'Analyze'}
              </ButtonLink>
            </div>

            {item.analysis ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <LifecycleBadge action={item.analysis.recommendation} size="md" />
                  <Badge tone="neutral">Confidence {percent(item.analysis.confidence.condition ?? 0, 1)}%</Badge>
                  <Badge tone={item.analysis.source === 'demo' ? 'peach' : 'sage'}>
                    {item.analysis.source === 'demo' ? 'Demo sample result' : 'Backend analysis'}
                  </Badge>
                </div>
                <p className="text-[0.8125rem] leading-relaxed text-ink-soft">{item.analysis.explanation}</p>

                <div className="rounded-xl border border-line bg-cream/60 p-3">
                  <p className="mb-2 text-2xs font-semibold uppercase tracking-[0.12em] text-muted-light">
                    Observable details
                  </p>
                  <ul className="space-y-2">
                    {item.analysis.observations.map((observation) => (
                      <li key={observation.label} className="text-xs leading-relaxed">
                        <span className="font-medium text-ink">{observation.label}</span>
                        <span className="ml-1 text-muted">— {observation.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  {Object.entries(confidence).map(([field, value]) => (
                    <div key={field} className="rounded-lg border border-line p-2">
                      <dt className="capitalize text-muted">{field}</dt>
                      <dd className="font-medium text-ink">{percent(value, 1)}%</dd>
                      <ProgressBar value={value * 100} className="mt-1" label={`${field} confidence`} />
                    </div>
                  ))}
                </dl>

                <p className="text-2xs text-muted-light">
                  Analysed {formatDateTime(item.analysis.analysedAt)} · {item.analysis.engineLabel}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-line-strong p-5 text-center">
                <Sparkles className="mx-auto h-5 w-5 text-forest-300" aria-hidden />
                <p className="mt-2 text-[0.8125rem] text-muted">
                  No analysis saved for this item yet. Run the analyzer and it will use the photo you
                  already have here.
                </p>
                {/* Carries the item id, so the analyzer opens with this photo pre-filled. */}
                <ButtonLink to={`/app/analyzer?item=${itemId}`} size="sm" className="mt-3">
                  Analyze this item
                </ButtonLink>
              </div>
            )}
          </Card>

          {/* related outfits */}
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-serif text-[1.0625rem]">Saved outfits using this item</h2>
              <Badge tone="neutral">{relatedOutfits.length}</Badge>
            </div>
            {relatedOutfits.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-strong p-4 text-center">
                <p className="text-[0.8125rem] text-muted">
                  This item is not in any saved outfit yet.
                </p>
                <ButtonLink to="/app/outfits" size="sm" variant="outline" className="mt-2.5">
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Generate an outfit
                </ButtonLink>
              </div>
            ) : (
              <ul className="space-y-2">
                {relatedOutfits.map((outfit) => (
                  <li key={outfit.id}>
                    <Link
                      to={`/app/outfits/${outfit.id}`}
                      className="flex items-center gap-2.5 rounded-xl border border-line p-2.5 transition-colors hover:border-forest-200 hover:bg-forest-50/50 focus-ring"
                    >
                      <Trophy className="h-4 w-4 shrink-0 text-forest" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.8125rem] font-medium">{outfit.name}</span>
                        <span className="block text-2xs text-muted">
                          {outfit.occasion} · {outfit.itemIds.length} items · saved {relativeTime(outfit.savedAt)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* marketplace status */}
          <Card className="p-4 sm:p-5">
            <div className="mb-2 flex items-center gap-2">
              <Package className="h-4 w-4 text-forest" aria-hidden />
              <h2 className="font-serif text-[1.0625rem]">Marketplace status</h2>
            </div>
            <p className="text-[0.8125rem] leading-relaxed text-muted">
              {item.lifeCycleStatus === 'Listed'
                ? 'This item is currently listed in the marketplace.'
                : item.lifeCycleStatus === 'Donated'
                  ? 'This item has been donated and is no longer available for listing.'
                  : 'This item is not listed. You can create an exchange, donation, resale or repair listing from it.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink to="/app/listings" variant="outline" size="sm">
                My listings
              </ButtonLink>
              <ButtonLink to="/app/marketplace" variant="ghost" size="sm">
                Browse marketplace
              </ButtonLink>
            </div>
          </Card>
        </div>
      </div>

      {/* ------------------------------------------------------------- dialogs */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        loading={deleteMutation.isPending}
        title="Delete this item?"
        description="This permanently removes the garment from your wardrobe. Outfits that only use this item will be removed too."
        confirmLabel="Delete item"
      >
        <div className="flex items-center gap-3 rounded-xl border border-line bg-cream p-3">
          <SafeImage src={item.imageUrl} alt={item.name} wrapperClassName="h-14 w-12 rounded-lg" />
          <div>
            <p className="text-[0.8125rem] font-medium">{item.name}</p>
            <p className="text-xs text-muted">{item.category}</p>
          </div>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={donateOpen}
        onClose={() => setDonateOpen(false)}
        onConfirm={() => donateMutation.mutate()}
        loading={donateMutation.isPending}
        title="Confirm this donation has happened"
        description="Only confirm once the garment has actually been handed over. This records a donation activity in your sustainability log."
        confirmLabel="Yes, donation completed"
        tone="primary"
      >
        <p className="rounded-xl border border-line bg-cream p-3 text-[0.8125rem] leading-relaxed text-muted">
          If you have not handed it over yet, use <strong className="text-ink">Create listing</strong>{' '}
          instead to offer it in the marketplace first.
        </p>
      </ConfirmDialog>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit item"
        description="Update the details of this garment."
        size="lg"
        dismissible={!updateMutation.isPending}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={updateMutation.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => updateMutation.mutate(form)}
              loading={updateMutation.isPending}
              loadingLabel="Saving…"
            >
              Save changes
            </Button>
          </>
        }
      >
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Item name" htmlFor="edit-name" className="sm:col-span-2">
            <Input
              id="edit-name"
              value={form.name ?? ''}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <Field label="Category" htmlFor="edit-category">
            <Select
              id="edit-category"
              value={form.category ?? ''}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value as ClothingItem['category'] })
              }
            >
              {CLOTHING_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Condition" htmlFor="edit-condition">
            <Select
              id="edit-condition"
              value={form.condition ?? ''}
              onChange={(event) =>
                setForm({ ...form, condition: event.target.value as ClothingItem['condition'] })
              }
            >
              {CONDITIONS.map((condition) => (
                <option key={condition} value={condition}>
                  {condition}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Colour" htmlFor="edit-color">
            <Input
              id="edit-color"
              value={form.color ?? ''}
              onChange={(event) => setForm({ ...form, color: event.target.value })}
            />
          </Field>
          <Field label="Colour family" htmlFor="edit-color-family">
            <Select
              id="edit-color-family"
              value={form.colorFamily ?? ''}
              onChange={(event) =>
                setForm({ ...form, colorFamily: event.target.value as ClothingItem['colorFamily'] })
              }
            >
              {COLOR_FAMILIES.map((colour) => (
                <option key={colour} value={colour}>
                  {colour}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Pattern" htmlFor="edit-pattern">
            <Select
              id="edit-pattern"
              value={form.pattern ?? ''}
              onChange={(event) =>
                setForm({ ...form, pattern: event.target.value as ClothingItem['pattern'] })
              }
            >
              {PATTERNS.map((pattern) => (
                <option key={pattern} value={pattern}>
                  {pattern}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Material" htmlFor="edit-material">
            <Input
              id="edit-material"
              value={form.material ?? ''}
              onChange={(event) => setForm({ ...form, material: event.target.value })}
            />
          </Field>
          <Field label="Brand" htmlFor="edit-brand">
            <Input
              id="edit-brand"
              value={form.brand ?? ''}
              onChange={(event) => setForm({ ...form, brand: event.target.value })}
            />
          </Field>
          <Field label="Size" htmlFor="edit-size">
            <Input
              id="edit-size"
              value={form.size ?? ''}
              onChange={(event) => setForm({ ...form, size: event.target.value })}
            />
          </Field>
          <div className="sm:col-span-2">
            <span className="field-label">Style tags</span>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_TAGS.map((style) => {
                const active = (form.style ?? []).includes(style);
                return (
                  <Chip
                    key={style}
                    active={active}
                    onClick={() =>
                      setForm({
                        ...form,
                        style: active
                          ? (form.style ?? []).filter((value) => value !== style)
                          : [...(form.style ?? []), style],
                      })
                    }
                  >
                    {style}
                  </Chip>
                );
              })}
            </div>
          </div>
          <Field label="Notes" htmlFor="edit-notes" className="sm:col-span-2">
            <Textarea
              id="edit-notes"
              rows={3}
              value={form.notes ?? ''}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
