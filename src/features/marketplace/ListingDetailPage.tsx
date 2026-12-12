import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Eye,
  Heart,
  Info,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Star,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConditionBadge, ListingTypeBadge, StatusBadge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { ErrorState, PageLoader } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Avatar } from '@/components/common/Avatar';
import { Field, Input, Select, Textarea } from '@/components/forms/Field';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { useDemoMode } from '@/contexts/DemoModeContext';
import { marketplaceService } from '@/services/marketplace.service';
import { requestService } from '@/services/request.service';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import { requestSchema, type RequestValues } from '@/lib/validation';
import { formatCurrency, formatDate, relativeTime } from '@/lib/utils';
import type { MarketplaceListing } from '@/types';

const ACTION_COPY: Record<
  MarketplaceListing['listingType'],
  { label: string; heading: string; hint: string }
> = {
  Exchange: {
    label: 'Request Exchange',
    heading: 'Request an exchange',
    hint: 'Tell the owner what you would like to offer in return. You can optionally attach one of your own wardrobe items.',
  },
  Donation: {
    label: 'Request Donation',
    heading: 'Request this donation',
    hint: 'Explain why you would like this item. Donation requests are free — no payment is involved.',
  },
  Sale: {
    label: 'Make an offer',
    heading: 'Make an offer',
    hint: 'Name your price. The owner can accept it, and you pay in cash on delivery once they do.',
  },
  Repair: {
    label: 'Request Repair Service',
    heading: 'Request this repair service',
    hint: 'Describe the garment and the problem. The provider will confirm whether it is fixable before you hand anything over.',
  },
};

export default function ListingDetailPage() {
  const { listingId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { isDemo } = useDemoMode();
  const { success, error: toastError } = useToast();

  const [activeImage, setActiveImage] = useState(0);
  const [requestOpen, setRequestOpen] = useState(false);
  const [sellerOpen, setSellerOpen] = useState(false);

  const listingQuery = useQuery({
    queryKey: queryKeys.marketplace.detail(listingId),
    queryFn: () => marketplaceService.get(listingId),
  });

  const wardrobeQuery = useQuery({
    queryKey: queryKeys.wardrobe.list({}),
    queryFn: () => wardrobeService.list({}),
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.requests.forListing(listingId),
    queryFn: () => requestService.listForListing(listingId),
    enabled: Boolean(user),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RequestValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: { message: '', offeredItemId: '', offerPrice: '' },
  });

  const listing = listingQuery.data;
  const isOwner = Boolean(listing && user && listing.sellerId === user.id);
  const existingRequest = requestsQuery.data?.find(
    (request) => request.status === 'Pending' || request.status === 'Accepted',
  );

  const createRequestMutation = useMutation({
    mutationFn: (values: RequestValues) => {
      if (!listing) throw new Error('Listing not available.');
      const offered = (wardrobeQuery.data ?? []).find((item) => item.id === values.offeredItemId);
      return requestService.create({
        listing,
        message: values.message,
        offeredItemId: offered?.id,
        offeredItemName: offered?.name,
        offerPrice:
          typeof values.offerPrice === 'number' && values.offerPrice > 0
            ? values.offerPrice
            : undefined,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      setRequestOpen(false);
      reset();
      success('Request sent', 'The owner has been notified. You can track it under My Requests.');
    },
    onError: (error) =>
      toastError(
        'Could not send the request',
        error instanceof Error ? error.message : 'Please try again.',
      ),
  });

  if (listingQuery.isLoading) return <PageLoader label="Loading listing…" />;

  if (listingQuery.isError || !listing) {
    return (
      <ErrorState
        title="Listing not found"
        description="This listing may have been removed or is no longer available."
        onRetry={() => navigate('/app/marketplace')}
      />
    );
  }

  const actionCopy = ACTION_COPY[listing.listingType];
  const price = formatCurrency(listing.price, listing.currency ?? 'BDT');

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: 'Marketplace', to: '/app/marketplace' },
          { label: listing.title },
        ]}
        title={listing.title}
        description={`${listing.category} · ${listing.condition} · ${listing.location}`}
        actions={
          <Button variant="ghost" onClick={() => navigate('/app/marketplace')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to marketplace
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        {/* gallery + description */}
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <SafeImage
              src={listing.images[activeImage] ?? listing.images[0]}
              alt={`${listing.title} — photo ${activeImage + 1}`}
              wrapperClassName="aspect-[4/5] w-full"
            />
            {listing.images.length > 1 && (
              <div className="flex gap-2 p-3">
                {listing.images.map((image, index) => (
                  <button
                    key={`${image.slice(0, 20)}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    aria-label={`Show photo ${index + 1}`}
                    aria-current={index === activeImage}
                    className={`overflow-hidden rounded-lg border-2 transition-colors ${
                      index === activeImage ? 'border-forest' : 'border-transparent hover:border-line-strong'
                    }`}
                  >
                    <SafeImage src={image} alt="" wrapperClassName="h-16 w-14" />
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="font-serif text-[1.0625rem]">Description</h2>
            <p className="mt-2 whitespace-pre-line text-[0.875rem] leading-relaxed text-ink-soft">
              {listing.description}
            </p>

            <dl className="mt-4 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
              {[
                ['Category', listing.category],
                ['Condition', listing.condition],
                ['Size', listing.size ?? 'Not specified'],
                ['Brand', listing.brand ?? 'Not specified'],
                ['Location', listing.location],
                ['Listed', formatDate(listing.createdAt)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 text-[0.8125rem]">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {listing.listingType === 'Repair' && listing.repairDetails && (
            <Card className="p-4 sm:p-5">
              <h2 className="flex items-center gap-2 font-serif text-[1.0625rem]">
                <Wrench className="h-4 w-4 text-forest" aria-hidden />
                Repair service details
              </h2>
              <dl className="mt-3 space-y-2 text-[0.8125rem]">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Service type</dt>
                  <dd className="text-right font-medium">{listing.repairDetails.serviceType}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Turnaround</dt>
                  <dd className="text-right font-medium">{listing.repairDetails.turnaround}</dd>
                </div>
              </dl>
              {listing.repairDetails.includes.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {listing.repairDetails.includes.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-[0.8125rem] text-ink-soft">
                      <Check className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        {/* action panel */}
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <ListingTypeBadge type={listing.listingType} size="md" />
              <StatusBadge status={listing.status} size="md" />
              <ConditionBadge condition={listing.condition} size="md" />
            </div>

            {price && (
              <p className="mt-3 font-serif text-3xl leading-none text-ink">
                {price}
                <span className="ml-1.5 text-xs font-sans font-normal text-muted">asking price</span>
              </p>
            )}

            {listing.listingType === 'Exchange' && listing.exchangePreference && (
              <div className="mt-3 rounded-xl bg-forest-50 p-3">
                <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-forest-800">
                  Looking for in return
                </p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-forest-900">
                  {listing.exchangePreference}
                </p>
              </div>
            )}

            {listing.listingType === 'Donation' && listing.donationNote && (
              <div className="mt-3 rounded-xl bg-[#EDF3F6] p-3">
                <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-[#3E6072]">
                  Donation note
                </p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-[#2F4C5C]">
                  {listing.donationNote}
                </p>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden />
                {listing.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3 w-3" aria-hidden />
                {listing.views} views
              </span>
              <span>Listed {relativeTime(listing.createdAt)}</span>
            </div>

            <div className="mt-4 space-y-2 border-t border-line pt-4">
              {isOwner ? (
                <>
                  <p className="rounded-xl bg-cream p-3 text-[0.8125rem] leading-relaxed text-muted">
                    This is your listing. You cannot send a request to yourself — manage it from My
                    Listings instead.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink to="/app/listings" variant="outline" size="md">
                      <Package className="h-4 w-4" aria-hidden />
                      Manage listing
                    </ButtonLink>
                    <ButtonLink to={`/app/listings/edit/${listing.id}`} variant="ghost" size="md">
                      <Pencil className="h-4 w-4" aria-hidden />
                      Edit
                    </ButtonLink>
                  </div>
                </>
              ) : existingRequest ? (
                <div className="rounded-xl border border-forest-200 bg-forest-50 p-3">
                  <p className="text-[0.8125rem] font-medium text-forest-900">
                    You already have a {existingRequest.status.toLowerCase()} request on this listing.
                  </p>
                  <p className="mt-1 text-xs text-forest-800">{existingRequest.message}</p>
                  <ButtonLink to="/app/requests" variant="outline" size="sm" className="mt-2.5">
                    View my requests
                  </ButtonLink>
                </div>
              ) : listing.status !== 'Active' ? (
                <p className="flex items-start gap-2 rounded-xl bg-cream p-3 text-[0.8125rem] text-muted">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden />
                  This listing is {listing.status.toLowerCase()}
                  {listing.status === 'Pending'
                    ? ' — it is reserved for a delivery order, and is not accepting new requests.'
                    : ' and is not accepting new requests.'}
                </p>
              ) : listing.listingType === 'Sale' ? (
                <>
                  <Button
                    fullWidth
                    size="lg"
                    onClick={() => navigate(`/app/checkout/${listing.id}`)}
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden />
                    Buy now{price ? ` — ${price}` : ''}
                  </Button>
                  <Button variant="outline" fullWidth onClick={() => setRequestOpen(true)}>
                    <MessageCircle className="h-4 w-4" aria-hidden />
                    Make an offer instead
                  </Button>
                </>
              ) : (
                <Button fullWidth size="lg" onClick={() => setRequestOpen(true)}>
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  {actionCopy.label}
                </Button>
              )}

              <Button variant="outline" size="md" fullWidth onClick={() => setSellerOpen(true)}>
                View seller details
              </Button>
            </div>

            <p className="mt-3 flex items-start gap-1.5 text-2xs leading-relaxed text-muted-light">
              <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              {listing.listingType === 'Sale'
                ? 'Cash on delivery: you give a delivery address at checkout and pay the seller when the item arrives. ReWear takes no payment.'
                : isDemo
                  ? 'Demo marketplace: no payment, delivery or handover actually takes place.'
                  : 'Exchanges, donations and repairs involve no payment. Handover is arranged between members.'}
            </p>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <Avatar name={listing.sellerName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.875rem] font-medium">{listing.sellerName}</p>
                <p className="flex items-center gap-1 text-2xs text-muted">
                  <Star className="h-3 w-3 fill-current text-[#8A6316]" aria-hidden />
                  {listing.sellerRating?.toFixed(1) ?? 'New'} · {listing.location}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Requests are answered by the owner. ReWear shows the request status so you always know
              where things stand.
            </p>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-serif text-[1.0625rem]">
              <ShieldAlert className="h-4 w-4 text-forest" aria-hidden />
              Before you request
            </h2>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-muted">
              <li>• Condition notes come from the owner, not from ReWear.</li>
              <li>• Ask about measurements or flaws before agreeing.</li>
              <li>• A request is pending until the owner responds — nothing is confirmed automatically.</li>
              <li>• Only the owner can accept or decline a request.</li>
            </ul>
          </Card>
        </div>
      </div>

      {/* request modal */}
      <Modal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title={actionCopy.heading}
        description={actionCopy.hint}
        dismissible={!createRequestMutation.isPending}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRequestOpen(false)} disabled={createRequestMutation.isPending}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit((values) => createRequestMutation.mutate(values))}
              loading={createRequestMutation.isPending}
              loadingLabel="Sending request…"
            >
              Send request
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="flex items-center gap-3 rounded-xl border border-line bg-cream p-2.5">
            <SafeImage src={listing.images[0]} alt={listing.title} wrapperClassName="h-14 w-12 rounded-lg" />
            <div className="min-w-0">
              <p className="truncate text-[0.8125rem] font-medium">{listing.title}</p>
              <p className="text-2xs text-muted">
                {listing.listingType} · {listing.condition} · {listing.sellerName}
              </p>
            </div>
          </div>

          <Field
            label="Message to the owner"
            htmlFor="request-message"
            required
            error={errors.message?.message}
            hint="Be specific — mention sizing, timing and anything you want to check."
          >
            <Textarea
              id="request-message"
              rows={4}
              placeholder="Hi! I would love this piece — could we arrange a handover this week?"
              invalid={Boolean(errors.message)}
              {...register('message')}
            />
          </Field>

          {listing.listingType === 'Sale' && (
            <Field
              label="Your offer"
              htmlFor="request-offer"
              optionalLabel={price ? `optional · asking ${price}` : 'optional'}
              hint="Leave it empty to accept the asking price. You pay only after the owner accepts."
            >
              <Input
                id="request-offer"
                type="number"
                min={1}
                step={1}
                placeholder={listing.price ? String(listing.price) : 'e.g. 300'}
                {...register('offerPrice')}
              />
            </Field>
          )}

          {listing.listingType === 'Exchange' && (
            <Field
              label="Offer one of your items"
              htmlFor="offered-item"
              optionalLabel="optional"
              hint="The owner can see what you would swap in return."
            >
              <Select id="offered-item" {...register('offeredItemId')}>
                <option value="">No item offered yet</option>
                {(wardrobeQuery.data ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.category})
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <p className="rounded-lg bg-cream px-2.5 py-2 text-2xs leading-relaxed text-muted">
            {listing.listingType === 'Sale'
              ? 'This sends an offer only. Nothing is charged and the listing stays open until the owner accepts.'
              : 'This sends a request only. No payment is taken and nothing is committed until both sides agree.'}
          </p>
        </div>
      </Modal>

      {/* seller modal */}
      <Modal open={sellerOpen} onClose={() => setSellerOpen(false)} title="Seller details" size="sm">
        <div className="flex items-center gap-3">
          <Avatar name={listing.sellerName} size="lg" />
          <div>
            <p className="font-serif text-lg">{listing.sellerName}</p>
            <p className="flex items-center gap-1 text-xs text-muted">
              <Star className="h-3 w-3 fill-current text-[#8A6316]" aria-hidden />
              {listing.sellerRating?.toFixed(1) ?? 'New member'} · member since 2024
            </p>
          </div>
        </div>
        <dl className="mt-4 space-y-2 text-[0.8125rem]">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Location</dt>
            <dd className="font-medium">{listing.location}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Listings</dt>
            <dd className="font-medium">{(listing.sellerId ? 1 : 0) + 2} active</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Response style</dt>
            <dd className="font-medium">Usually replies within 2 days</dd>
          </div>
        </dl>
        <p className="mt-3 rounded-lg bg-cream px-2.5 py-2 text-2xs leading-relaxed text-muted">
          ReWear does not provide direct messaging yet. Send a request with your question in the
          message field and the owner will see it.
        </p>
        <div className="mt-4 flex gap-2">
          <Button
            fullWidth
            variant="outline"
            onClick={() => {
              setSellerOpen(false);
              setRequestOpen(true);
            }}
          >
            <Heart className="h-4 w-4" aria-hidden />
            Send a request
          </Button>
        </div>
      </Modal>

      <p className="mt-5 text-center text-2xs text-muted-light">
        Looking for something else?{' '}
        <Link to="/app/marketplace" className="font-medium text-forest hover:underline">
          Back to the marketplace
        </Link>
      </p>
    </div>
  );
}
