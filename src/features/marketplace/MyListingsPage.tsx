import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye,
  Package,
  Pencil,
  Plus,
  Power,
  Trash2,
  UserCheck,
  XCircle,
  CheckCircle2,
  Clock,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { ConfirmDialog } from '@/components/common/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Tabs } from '@/components/common/Tabs';
import { useToast } from '@/contexts/ToastContext';
import { marketplaceService } from '@/services/marketplace.service';
import { requestService } from '@/services/request.service';
import { deliveryService } from '@/services/delivery.service';
import { queryKeys } from '@/lib/query-keys';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { MarketplaceListing } from '@/types';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'Active', label: 'Active' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Inactive', label: 'Inactive' },
];

export default function MyListingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();

  const [tab, setTab] = useState('all');
  const [pendingDelete, setPendingDelete] = useState<MarketplaceListing | null>(null);

  const listingsQuery = useQuery({
    queryKey: queryKeys.marketplace.mine,
    queryFn: () => marketplaceService.listMine(),
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.requests.mine,
    queryFn: () => requestService.listMine(),
  });

  /*
   * Sales totals come from the delivery records rather than from the listings: "sold" means the order
   * was actually delivered and the cash collected, not that someone clicked buy.
   */
  const salesQuery = useQuery({
    queryKey: queryKeys.deliveries.summary,
    queryFn: () => deliveryService.summary(),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: MarketplaceListing['status'] }) =>
      marketplaceService.setStatus(id, status),
    onSuccess: (listing) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      success('Listing updated', `“${listing.title}” is now ${listing.status.toLowerCase()}.`);
    },
    onError: (error) =>
      toastError('Could not update the listing', error instanceof Error ? error.message : 'Try again.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => marketplaceService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      setPendingDelete(null);
      success('Listing removed', 'It no longer appears in the marketplace.');
    },
    onError: (error) =>
      toastError('Could not remove the listing', error instanceof Error ? error.message : 'Try again.'),
  });

  const listings = listingsQuery.data ?? [];
  const received = requestsQuery.data?.received ?? [];

  const counts = useMemo(
    () => ({
      all: listings.length,
      Active: listings.filter((listing) => listing.status === 'Active').length,
      Pending: listings.filter((listing) => listing.status === 'Pending').length,
      Completed: listings.filter((listing) => listing.status === 'Completed').length,
      Inactive: listings.filter((listing) => listing.status === 'Inactive').length,
    }),
    [listings],
  );

  const visible = tab === 'all' ? listings : listings.filter((listing) => listing.status === tab);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'My Listings' }]}
        title="My Listings"
        description="Everything you have listed in the circular marketplace. Manage status, respond to requests and edit details."
        actions={
          <ButtonLink to="/app/marketplace/new">
            <Plus className="h-4 w-4" aria-hidden />
            Create listing
          </ButtonLink>
        }
      >
        <div className="mt-4">
          <Tabs
            items={TABS.map((item) => ({
              ...item,
              count: counts[item.value as keyof typeof counts] ?? 0,
            }))}
            value={tab}
            onChange={setTab}
            ariaLabel="Filter listings by status"
          />
        </div>
      </PageHeader>

      {salesQuery.data && (salesQuery.data.collectedCount > 0 || salesQuery.data.dueCount > 0) && (
        <Card className="mb-4 p-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-forest" aria-hidden />
            <h2 className="font-serif text-[1.0625rem]">Sales</h2>
            <Badge tone="warning">Cash on delivery</Badge>
          </div>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-forest-50 p-3">
              <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-forest-800">
                Cash collected
              </dt>
              <dd className="mt-0.5 font-serif text-2xl text-forest-900">
                {formatCurrency(salesQuery.data.collected, salesQuery.data.currency)}
              </dd>
              <dd className="text-2xs text-forest-800">
                {salesQuery.data.collectedCount} delivered order
                {salesQuery.data.collectedCount === 1 ? '' : 's'}
              </dd>
            </div>
            <div className="rounded-xl bg-cream p-3">
              <dt className="text-2xs font-semibold uppercase tracking-[0.12em] text-muted">
                To collect on delivery
              </dt>
              <dd className="mt-0.5 font-serif text-2xl">
                {formatCurrency(salesQuery.data.due, salesQuery.data.currency)}
              </dd>
              <dd className="text-2xs text-muted">
                {salesQuery.data.dueCount} order{salesQuery.data.dueCount === 1 ? '' : 's'} on the way
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-2xs leading-relaxed text-muted">
            You collect cash when you hand the item over, then mark the order delivered. ReWear takes
            no payment and arranges no courier.
          </p>
        </Card>
      )}

      {listingsQuery.isLoading ? (
        <SkeletonRows count={4} />
      ) : listingsQuery.isError ? (
        <ErrorState
          title="Listings could not be loaded"
          description="There was a problem fetching your listings."
          onRetry={() => void listingsQuery.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={tab === 'all' ? 'You have no listings yet' : `No ${tab.toLowerCase()} listings`}
          description={
            tab === 'all'
              ? 'List a garment you no longer wear — exchange it, donate it, resell it, or offer a repair service.'
              : 'Try another status tab to see the rest of your listings.'
          }
          action={
            tab === 'all'
              ? { label: 'Create your first listing', to: '/app/marketplace/new' }
              : { label: 'Show all listings', onClick: () => setTab('all') }
          }
        />
      ) : (
        <div className="space-y-3">
          {visible.map((listing) => {
            const listingRequests = received.filter((request) => request.listingId === listing.id);
            const pendingCount = listingRequests.filter((request) => request.status === 'Pending').length;

            return (
              <Card key={listing.id} className="overflow-hidden">
                <div className="flex flex-col gap-4 p-3.5 sm:flex-row sm:items-start">
                  <Link to={`/app/marketplace/${listing.id}`} className="shrink-0 focus-ring">
                    <SafeImage
                      src={listing.images[0]}
                      alt={listing.title}
                      wrapperClassName="h-24 w-20 rounded-xl sm:h-28 sm:w-24"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={listing.status} />
                      <Badge tone="neutral">{listing.listingType}</Badge>
                      <Badge tone="neutral">{listing.category}</Badge>
                      {listing.price != null && (
                        <Badge tone="clay">{formatCurrency(listing.price, listing.currency ?? 'BDT')}</Badge>
                      )}
                      {pendingCount > 0 && (
                        <Badge tone="warning">
                          <Clock className="h-3 w-3" aria-hidden />
                          {pendingCount} pending request{pendingCount === 1 ? '' : 's'}
                        </Badge>
                      )}
                    </div>

                    <Link
                      to={`/app/marketplace/${listing.id}`}
                      className="mt-1.5 block text-[0.9375rem] font-medium hover:text-forest focus-ring"
                    >
                      {listing.title}
                    </Link>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
                      {listing.description}
                    </p>
                    <p className="mt-1.5 text-2xs text-muted-light">
                      {listing.condition} · {listing.location} · listed {formatDate(listing.createdAt)} ·{' '}
                      {listing.views} views
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <ButtonLink to={`/app/marketplace/${listing.id}`} size="sm" variant="outline">
                        <Eye className="h-3.5 w-3.5" aria-hidden />
                        View details
                      </ButtonLink>
                      <ButtonLink to={`/app/listings/edit/${listing.id}`} size="sm" variant="outline">
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                        Edit
                      </ButtonLink>
                      <ButtonLink to={`/app/requests?listing=${listing.id}`} size="sm" variant="ghost">
                        <UserCheck className="h-3.5 w-3.5" aria-hidden />
                        View requests{listingRequests.length ? ` (${listingRequests.length})` : ''}
                      </ButtonLink>

                      {listing.status === 'Active' ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => statusMutation.mutate({ id: listing.id, status: 'Inactive' })}
                          loading={
                            statusMutation.isPending && statusMutation.variables?.id === listing.id
                          }
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden />
                          Mark inactive
                        </Button>
                      ) : listing.status === 'Inactive' ? (
                        <Button
                          size="sm"
                          variant="subtle"
                          onClick={() => statusMutation.mutate({ id: listing.id, status: 'Active' })}
                          loading={
                            statusMutation.isPending && statusMutation.variables?.id === listing.id
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                          Reactivate
                        </Button>
                      ) : null}

                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-[#B4453A]"
                        onClick={() => setPendingDelete(listing)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>

                {listingRequests.length > 0 && (
                  <div className="border-t border-line bg-cream/60 px-3.5 py-2.5">
                    <p className="mb-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-muted-light">
                      Recent requests
                    </p>
                    <ul className="space-y-1">
                      {listingRequests.slice(0, 3).map((request) => (
                        <li key={request.id} className="flex flex-wrap items-center gap-2 text-2xs">
                          <StatusBadge status={request.status} />
                          <span className="font-medium text-ink">{request.requesterName}</span>
                          <span className="text-muted">· {request.type} · {formatDate(request.createdAt)}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      to={`/app/requests?listing=${listing.id}`}
                      className="mt-1.5 inline-block text-2xs font-medium text-forest hover:underline"
                    >
                      Respond to requests →
                    </Link>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-5 flex flex-col items-start justify-between gap-2 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center">
        <p className="text-xs leading-relaxed text-muted">
          <Power className="mr-1 inline h-3.5 w-3.5 text-forest" aria-hidden />
          Marking a listing inactive hides it from the marketplace without deleting the record.
        </p>
        <Button variant="ghost" size="sm" onClick={() => navigate('/app/requests')}>
          <XCircle className="h-3.5 w-3.5" aria-hidden />
          Go to all requests
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteMutation.mutate(pendingDelete.id);
        }}
        loading={deleteMutation.isPending}
        title="Remove this listing?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” will be removed from the marketplace. Existing requests are kept for your records.`
            : undefined
        }
        confirmLabel="Remove listing"
      />
    </div>
  );
}
