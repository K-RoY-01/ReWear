import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowRight, Info } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Field, Input, Select, Textarea } from '@/components/forms/Field';
import { MultiImageUpload } from '@/components/forms/ImageUpload';
import { listingSchema, type ListingFormValues } from '@/lib/validation';
import {
  CLOTHING_CATEGORIES,
  CONDITIONS,
  LISTING_TYPES,
  type ListingType,
} from '@/types';
import type { ListingFormPayload } from '@/services/listing-types';
import { cn } from '@/lib/utils';

const TYPE_HELP: Record<ListingType, { label: string; note: string }> = {
  Exchange: {
    label: 'Exchange',
    note: 'Swap with another member. Describe what you would like in return.',
  },
  Donation: {
    label: 'Donation',
    note: 'Give the item away for free. Add a note about collection.',
  },
  Sale: {
    label: 'Sale / Resale',
    note: 'Resale intent with an asking price. ReWear does not process payments.',
  },
  Repair: {
    label: 'Repair / Upcycling',
    note: 'Offer a mending, upcycling or alteration service.',
  },
};

export interface ListingFormProps {
  defaultValues?: Partial<ListingFormPayload>;
  onSubmit: (values: ListingFormPayload) => void | Promise<void>;
  submitting?: boolean;
  submitLabel?: string;
  serverError?: string | null;
  wardrobeOptions?: { id: string; name: string; imageUrl: string; category: string }[];
}

export function ListingForm({
  defaultValues,
  onSubmit,
  submitting,
  submitLabel = 'Publish listing',
  serverError,
  wardrobeOptions = [],
}: ListingFormProps) {
  const [listingType, setListingType] = useState<ListingType>(
    (defaultValues?.listingType as ListingType) ?? 'Exchange',
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ListingFormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      title: defaultValues?.title ?? '',
      description: defaultValues?.description ?? '',
      category: defaultValues?.category ?? 'Shirts',
      condition: defaultValues?.condition ?? 'Good',
      listingType: (defaultValues?.listingType as ListingType) ?? 'Exchange',
      location: defaultValues?.location ?? 'Dhaka, Bangladesh',
      price: defaultValues?.price as number | undefined,
      exchangePreference: defaultValues?.exchangePreference ?? '',
      donationNote: defaultValues?.donationNote ?? '',
      repairServiceType: defaultValues?.repairServiceType ?? '',
      repairTurnaround: defaultValues?.repairTurnaround ?? '',
      size: defaultValues?.size ?? '',
      brand: defaultValues?.brand ?? '',
      images: defaultValues?.images ?? [],
    },
  });

  const images = watch('images');
  const title = watch('title');
  const description = watch('description');

  useEffect(() => {
    reset({
      title: defaultValues?.title ?? '',
      description: defaultValues?.description ?? '',
      category: defaultValues?.category ?? 'Shirts',
      condition: defaultValues?.condition ?? 'Good',
      listingType: (defaultValues?.listingType as ListingType) ?? 'Exchange',
      location: defaultValues?.location ?? 'Dhaka, Bangladesh',
      price: defaultValues?.price as number | undefined,
      exchangePreference: defaultValues?.exchangePreference ?? '',
      donationNote: defaultValues?.donationNote ?? '',
      repairServiceType: defaultValues?.repairServiceType ?? '',
      repairTurnaround: defaultValues?.repairTurnaround ?? '',
      size: defaultValues?.size ?? '',
      brand: defaultValues?.brand ?? '',
      images: defaultValues?.images ?? [],
    });
    if (defaultValues?.listingType) setListingType(defaultValues.listingType as ListingType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultValues]);

  const completion = useMemo(() => {
    const checks = [
      images.length > 0,
      title.trim().length >= 6,
      description.trim().length >= 20,
      Boolean(defaultValues?.wardrobeItemId) || true,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [images.length, title, description, defaultValues?.wardrobeItemId]);

  const submit = handleSubmit((values) => {
    void onSubmit({
      title: values.title,
      description: values.description,
      category: values.category,
      condition: values.condition,
      listingType: values.listingType,
      location: values.location,
      price: values.listingType === 'Sale' ? Number(values.price ?? 0) : undefined,
      exchangePreference: values.listingType === 'Exchange' ? values.exchangePreference : undefined,
      donationNote: values.listingType === 'Donation' ? values.donationNote : undefined,
      repairServiceType: values.listingType === 'Repair' ? values.repairServiceType : undefined,
      repairTurnaround: values.listingType === 'Repair' ? values.repairTurnaround : undefined,
      size: values.size || undefined,
      brand: values.brand || undefined,
      images: values.images,
      wardrobeItemId: defaultValues?.wardrobeItemId ?? null,
    });
  });

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#E8C7C2] bg-[#FBEDEB] p-3 text-[0.8125rem] text-[#96382E]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {serverError}
            </div>
          )}

          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 font-serif text-[1.0625rem]">Listing type</h2>
            <div role="radiogroup" aria-label="Listing type" className="grid gap-2 sm:grid-cols-2">
              {LISTING_TYPES.map((type) => {
                const active = listingType === type;
                return (
                  <label
                    key={type}
                    className={cn(
                      'flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-all',
                      active
                        ? 'border-forest bg-forest-50 shadow-soft'
                        : 'border-line-strong bg-white hover:border-forest-300 hover:bg-forest-50/40',
                    )}
                  >
                    <input
                      type="radio"
                      value={type}
                      className="sr-only"
                      checked={active}
                      onChange={() => {
                        setListingType(type);
                        setValue('listingType', type, { shouldValidate: true });
                      }}
                    />
                    <span
                      aria-hidden
                      className={cn(
                        'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2',
                        active ? 'border-forest' : 'border-line-strong',
                      )}
                    >
                      {active && <span className="h-2 w-2 rounded-full bg-forest" />}
                    </span>
                    <span>
                      <span className="block text-[0.8125rem] font-medium">{TYPE_HELP[type].label}</span>
                      <span className="mt-0.5 block text-2xs leading-relaxed text-muted">
                        {TYPE_HELP[type].note}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.listingType && <p className="field-error">{errors.listingType.message}</p>}
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 font-serif text-[1.0625rem]">Item details</h2>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field
                label="Listing title"
                htmlFor="listing-title"
                required
                error={errors.title?.message}
                className="sm:col-span-2"
              >
                <Input
                  id="listing-title"
                  placeholder="e.g. Blue chambray shirt — soft, well loved"
                  invalid={Boolean(errors.title)}
                  {...register('title')}
                />
              </Field>

              <Field
                label="Description"
                htmlFor="listing-description"
                required
                error={errors.description?.message}
                hint="Be honest about wear, fit and any flaws."
                className="sm:col-span-2"
              >
                <Textarea
                  id="listing-description"
                  rows={5}
                  placeholder="How long you have had it, how it fits, any marks or repairs, and why you are passing it on."
                  invalid={Boolean(errors.description)}
                  {...register('description')}
                />
              </Field>

              <Field label="Category" htmlFor="listing-category" required error={errors.category?.message}>
                <Select id="listing-category" invalid={Boolean(errors.category)} {...register('category')}>
                  {CLOTHING_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Condition" htmlFor="listing-condition" required error={errors.condition?.message}>
                <Select id="listing-condition" invalid={Boolean(errors.condition)} {...register('condition')}>
                  {CONDITIONS.map((condition) => (
                    <option key={condition} value={condition}>
                      {condition}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Size" htmlFor="listing-size" optionalLabel="optional" error={errors.size?.message}>
                <Input id="listing-size" placeholder="e.g. M, 30, EU 40" {...register('size')} />
              </Field>

              <Field label="Brand" htmlFor="listing-brand" optionalLabel="optional" error={errors.brand?.message}>
                <Input id="listing-brand" placeholder="e.g. Muji" {...register('brand')} />
              </Field>

              <Field
                label="Location"
                htmlFor="listing-location"
                required
                error={errors.location?.message}
                hint="Area or city — helps people judge handover."
                className="sm:col-span-2"
              >
                <Input
                  id="listing-location"
                  placeholder="e.g. Dhanmondi, Dhaka"
                  invalid={Boolean(errors.location)}
                  {...register('location')}
                />
              </Field>

              {listingType === 'Exchange' && (
                <Field
                  label="What would you like in return?"
                  htmlFor="listing-exchange"
                  required
                  error={errors.exchangePreference?.message}
                  className="sm:col-span-2"
                >
                  <Input
                    id="listing-exchange"
                    placeholder="e.g. A linen shirt in neutral tones, size M"
                    invalid={Boolean(errors.exchangePreference)}
                    {...register('exchangePreference')}
                  />
                </Field>
              )}

              {listingType === 'Donation' && (
                <Field
                  label="Donation note"
                  htmlFor="listing-donation"
                  optionalLabel="optional"
                  error={errors.donationNote?.message}
                  hint="Collection instructions, who it might suit, or anything else."
                  className="sm:col-span-2"
                >
                  <Textarea id="listing-donation" rows={2} {...register('donationNote')} />
                </Field>
              )}

              {listingType === 'Sale' && (
                <Field
                  label="Asking price (USD)"
                  htmlFor="listing-price"
                  required
                  error={errors.price?.message}
                  hint="ReWear does not process payments — this is resale intent only."
                >
                  <Input
                    id="listing-price"
                    type="number"
                    min={0}
                    step={1}
                    placeholder="e.g. 42"
                    invalid={Boolean(errors.price)}
                    {...register('price')}
                  />
                </Field>
              )}

              {listingType === 'Repair' && (
                <>
                  <Field
                    label="Service offered"
                    htmlFor="listing-repair-service"
                    required
                    error={errors.repairServiceType?.message}
                  >
                    <Input
                      id="listing-repair-service"
                      placeholder="e.g. Darning and cuff re-knitting"
                      invalid={Boolean(errors.repairServiceType)}
                      {...register('repairServiceType')}
                    />
                  </Field>
                  <Field
                    label="Turnaround"
                    htmlFor="listing-repair-turnaround"
                    optionalLabel="optional"
                    error={errors.repairTurnaround?.message}
                  >
                    <Input
                      id="listing-repair-turnaround"
                      placeholder="e.g. 3–5 working days"
                      {...register('repairTurnaround')}
                    />
                  </Field>
                </>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <MultiImageUpload
              values={images}
              onChange={(next) => setValue('images', next, { shouldValidate: true })}
              error={errors.images?.message as string | undefined}
            />

            {wardrobeOptions.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="field-label">Link to a wardrobe item</p>
                <Select
                  aria-label="Link to a wardrobe item"
                  value={defaultValues?.wardrobeItemId ?? ''}
                  disabled
                  className="bg-cream"
                >
                  <option value={defaultValues?.wardrobeItemId ?? ''}>
                    {wardrobeOptions.find((item) => item.id === defaultValues?.wardrobeItemId)?.name ??
                      'Not linked'}
                  </option>
                </Select>
                <p className="field-hint">
                  Linked items are marked as <strong>Listed</strong> in your wardrobe.
                </p>
              </div>
            )}
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-[1.0625rem]">Listing readiness</h2>
              <Badge tone={completion === 100 ? 'success' : 'warning'}>{completion}%</Badge>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs">
              {[
                { done: images.length > 0, label: 'At least one photo' },
                { done: title.trim().length >= 6, label: 'A clear title' },
                { done: description.trim().length >= 20, label: 'An honest description' },
                { done: true, label: 'Category, condition and location' },
              ].map((row) => (
                <li key={row.label} className="flex items-center gap-2">
                  <span
                    className={cn(
                      'grid h-4 w-4 shrink-0 place-items-center rounded-full text-[0.5rem] font-bold',
                      row.done ? 'bg-forest text-white' : 'bg-cream-deep text-muted',
                    )}
                    aria-hidden
                  >
                    {row.done ? '✓' : '·'}
                  </span>
                  <span className={row.done ? 'text-ink-soft' : 'text-muted'}>{row.label}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4">
            <p className="flex items-start gap-2 text-2xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
              Your listing appears in the marketplace and in My Listings immediately. You can edit,
              deactivate or remove it at any time.
            </p>
          </Card>

          <Button type="submit" size="lg" fullWidth loading={submitting} loadingLabel="Publishing…">
            {submitLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>
    </form>
  );
}
