import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Banknote,
  Check,
  Info,
  MapPin,
  Package,
  Truck,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge, ConditionBadge } from '@/components/common/Badge';
import { ErrorState, PageLoader } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Field, Input, Textarea } from '@/components/forms/Field';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { marketplaceService } from '@/services/marketplace.service';
import { deliveryService } from '@/services/delivery.service';
import { queryKeys } from '@/lib/query-keys';
import { deliverySchema, type DeliveryValues } from '@/lib/validation';
import { formatCurrency } from '@/lib/utils';
import type { Delivery } from '@/types';

/**
 * Buy now — cash on delivery.
 *
 * ReWear takes no payment, so there is no method to choose and nothing to charge: the buyer supplies
 * an exact address, and the seller gets a delivery to make and cash to collect on arrival. The only
 * thing the app enforces is that the address is complete enough for a courier to find someone.
 */
export default function CheckoutPage() {
  const { listingId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  const [placed, setPlaced] = useState<{ delivery: Delivery; transactionId: string } | null>(null);

  const listingQuery = useQuery({
    queryKey: queryKeys.marketplace.detail(listingId),
    queryFn: () => marketplaceService.get(listingId),
  });

  const listing = listingQuery.data;
  const price = formatCurrency(listing?.price, listing?.currency ?? 'BDT');
  const isOwner = Boolean(listing && user && listing.sellerId === user.id);

  /* A sale can only be bought once, by someone who is not the owner. */
  const blockingReason = !listing
    ? null
    : isOwner
      ? 'This is your own listing.'
      : listing.listingType !== 'Sale'
        ? 'Only sale listings can be bought directly — send a request instead.'
        : listing.status !== 'Active'
          ? `This listing is ${listing.status.toLowerCase()} and cannot be bought.`
          : null;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DeliveryValues>({
    resolver: zodResolver(deliverySchema),
    defaultValues: {
      recipientName: user?.name ?? '',
      phone: '',
      addressLine1: '',
      addressLine2: '',
      city: 'Dhaka',
      postcode: '',
      landmark: '',
      instructions: '',
    },
  });

  const buyMutation = useMutation({
    mutationFn: (values: DeliveryValues) => {
      if (!listing) throw new Error('Listing not available.');
      return deliveryService.buy(listing, values);
    },
    onSuccess: (result) => {
      setPlaced(result);
      void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.deliveries.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      success('Order placed', 'The seller has your address and will send it cash on delivery.');
    },
    onError: (error) =>
      toastError(
        'Order could not be placed',
        error instanceof Error ? error.message : 'Please try again.',
      ),
  });

  if (listingQuery.isLoading) return <PageLoader label="Loading checkout…" />;

  if (listingQuery.isError || !listing) {
    return (
      <ErrorState
        title="Listing not found"
        description="This listing may have been removed or is no longer available."
        onRetry={() => navigate('/app/marketplace')}
      />
    );
  }

  /* ------------------------------ placed state ----------------------------- */
  if (placed) {
    const { delivery } = placed;
    return (
      <div>
        <PageHeader
          breadcrumbs={[
            { label: 'ReWear', to: '/app' },
            { label: 'Marketplace', to: '/app/marketplace' },
            { label: listing.title, to: `/app/marketplace/${listing.id}` },
            { label: 'Checkout' },
          ]}
          title="Order placed"
          description="The seller has your address. You pay in cash when the item arrives."
        />

        <Card className="mx-auto max-w-xl p-5 text-center sm:p-7">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-forest-50 text-forest">
            <Check className="h-7 w-7" aria-hidden />
          </div>
          <p className="mt-4 font-serif text-2xl">
            {formatCurrency(delivery.amount, delivery.currency)}
          </p>
          <p className="mt-1 text-sm text-muted">Cash on delivery</p>
          <Badge tone="warning" size="md" dot className="mt-3">
            Due on arrival
          </Badge>

          <div className="mt-5 rounded-xl border border-line bg-cream p-3 text-left">
            <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-muted">
              <MapPin className="h-3 w-3" aria-hidden /> Delivering to
            </p>
            <p className="mt-1 text-[0.8125rem] font-medium">{delivery.recipientName}</p>
            <p className="text-[0.8125rem] leading-relaxed text-ink-soft">
              {delivery.addressLine1}
              {delivery.addressLine2 ? `, ${delivery.addressLine2}` : ''}
              <br />
              {delivery.city}
              {delivery.postcode ? ` ${delivery.postcode}` : ''}
              {delivery.landmark ? (
                <>
                  <br />
                  Landmark: {delivery.landmark}
                </>
              ) : null}
              <br />
              {delivery.phone}
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-line p-3 text-left">
            <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-muted">
              What happens next
            </p>
            <ol className="mt-1.5 space-y-1 text-[0.8125rem] leading-relaxed text-ink-soft">
              <li>1. {listing.sellerName} sends the item to the address above.</li>
              <li>2. You pay {formatCurrency(delivery.amount, delivery.currency)} in cash on arrival.</li>
              <li>3. The order is marked delivered, and the activity is logged for both of you.</li>
            </ol>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <ButtonLink to="/app/transactions" variant="primary">
              Track this order
            </ButtonLink>
            <ButtonLink to="/app/marketplace" variant="outline">
              Keep browsing
            </ButtonLink>
          </div>

          <p className="mt-4 text-2xs leading-relaxed text-muted-light">
            ReWear takes no payment and arranges no courier. The address and the amount due are
            recorded so both sides see the same order.
          </p>
        </Card>
      </div>
    );
  }

  /* ----------------------------- delivery form ---------------------------- */
  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: 'Marketplace', to: '/app/marketplace' },
          { label: listing.title, to: `/app/marketplace/${listing.id}` },
          { label: 'Checkout' },
        ]}
        title="Checkout"
        description="Cash on delivery — enter the exact address and pay when the item arrives."
        actions={
          <Button variant="ghost" onClick={() => navigate(`/app/marketplace/${listing.id}`)}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to listing
          </Button>
        }
      />

      <form
        onSubmit={handleSubmit((values) => buyMutation.mutate(values))}
        className="grid gap-5 lg:grid-cols-[1fr_0.85fr]"
      >
        <Card className="p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-serif text-[1.0625rem]">
            <Truck className="h-4 w-4 text-forest" aria-hidden />
            Delivery address
          </h2>
          <p className="mt-1 text-xs text-muted">
            The seller sees exactly this. Be specific — house, road, area and a landmark the courier
            can ask for.
          </p>

          <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
            <Field
              label="Recipient name"
              htmlFor="delivery-name"
              required
              error={errors.recipientName?.message}
            >
              <Input
                id="delivery-name"
                placeholder="Who should the courier ask for?"
                invalid={Boolean(errors.recipientName)}
                {...register('recipientName')}
              />
            </Field>

            <Field
              label="Phone number"
              htmlFor="delivery-phone"
              required
              error={errors.phone?.message}
              hint="The courier calls this number on arrival."
            >
              <Input
                id="delivery-phone"
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                invalid={Boolean(errors.phone)}
                {...register('phone')}
              />
            </Field>

            <Field
              label="Address line 1"
              htmlFor="delivery-line1"
              required
              error={errors.addressLine1?.message}
              hint="House / flat number, road, area."
              className="sm:col-span-2"
            >
              <Input
                id="delivery-line1"
                placeholder="Flat 5B, House 27, Road 11, Banani"
                invalid={Boolean(errors.addressLine1)}
                {...register('addressLine1')}
              />
            </Field>

            <Field
              label="Address line 2"
              htmlFor="delivery-line2"
              optionalLabel="optional"
              error={errors.addressLine2?.message}
              className="sm:col-span-2"
            >
              <Input id="delivery-line2" placeholder="Block, sector, or building name" {...register('addressLine2')} />
            </Field>

            <Field label="City" htmlFor="delivery-city" required error={errors.city?.message}>
              <Input
                id="delivery-city"
                placeholder="Dhaka"
                invalid={Boolean(errors.city)}
                {...register('city')}
              />
            </Field>

            <Field
              label="Postcode"
              htmlFor="delivery-postcode"
              optionalLabel="optional"
              error={errors.postcode?.message}
            >
              <Input id="delivery-postcode" placeholder="1213" {...register('postcode')} />
            </Field>

            <Field
              label="Landmark"
              htmlFor="delivery-landmark"
              optionalLabel="optional"
              error={errors.landmark?.message}
              hint="A nearby shop, mosque or school — couriers in Dhaka navigate by these."
              className="sm:col-span-2"
            >
              <Input id="delivery-landmark" placeholder="Opposite Kemal Ataturk Avenue" {...register('landmark')} />
            </Field>

            <Field
              label="Delivery instructions"
              htmlFor="delivery-instructions"
              optionalLabel="optional"
              error={errors.instructions?.message}
              className="sm:col-span-2"
            >
              <Textarea
                id="delivery-instructions"
                rows={2}
                placeholder="Call before arriving, deliver after 5pm, leave with the guard…"
                {...register('instructions')}
              />
            </Field>
          </div>

          <div className="mt-4 rounded-xl bg-cream p-3">
            <p className="flex items-start gap-2 text-2xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
              Your address is shared with the seller only, so they can make the delivery. ReWear
              arranges no courier and takes no payment.
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <h2 className="font-serif text-[1.0625rem]">Order summary</h2>
            <div className="mt-3 flex items-center gap-3">
              <SafeImage
                src={listing.images[0]}
                alt={listing.title}
                wrapperClassName="h-20 w-16 rounded-xl"
              />
              <div className="min-w-0">
                <p className="truncate text-[0.875rem] font-medium">{listing.title}</p>
                <p className="text-2xs text-muted">
                  {listing.category} · {listing.location}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <ConditionBadge condition={listing.condition} />
                  {listing.size && <Badge tone="neutral">Size {listing.size}</Badge>}
                </div>
              </div>
            </div>

            <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[0.8125rem]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Item</dt>
                <dd className="font-medium">{price}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Delivery</dt>
                <dd className="font-medium">Arranged with the seller</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-line pt-1.5">
                <dt className="font-medium">Pay in cash on arrival</dt>
                <dd className="font-serif text-base">{price}</dd>
              </div>
            </dl>

            {blockingReason ? (
              <p className="mt-4 rounded-xl bg-cream p-3 text-[0.8125rem] text-muted">
                {blockingReason}
              </p>
            ) : (
              <>
                <Button
                  type="submit"
                  fullWidth
                  size="lg"
                  className="mt-4"
                  loading={buyMutation.isPending}
                  loadingLabel="Placing order…"
                >
                  <Package className="h-4 w-4" aria-hidden />
                  Place order
                </Button>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-2xs text-muted">
                  <Banknote className="h-3 w-3" aria-hidden />
                  Nothing is charged now — you pay on delivery.
                </p>
              </>
            )}
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="font-serif text-[1.0625rem]">Seller</h2>
            <p className="mt-1.5 text-[0.875rem] font-medium">{listing.sellerName}</p>
            <p className="text-2xs text-muted">{listing.location}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Orders are answered by the owner. ReWear records the delivery state so both sides see
              the same thing.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}
