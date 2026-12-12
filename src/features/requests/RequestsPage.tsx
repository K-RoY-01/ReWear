import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  Clock,
  Inbox,
  Info,
  ListChecks,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Badge, ListingTypeBadge, StatusBadge } from '@/components/common/Badge';
import { ConfirmDialog } from '@/components/common/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/common/States';
import { SafeImage } from '@/components/common/SafeImage';
import { Tabs } from '@/components/common/Tabs';
import { useToast } from '@/contexts/ToastContext';
import { requestService } from '@/services/request.service';
import { transactionService } from '@/services/transaction.service';
import { queryKeys } from '@/lib/query-keys';
import { formatCurrency, formatDate, relativeTime } from '@/lib/utils';
import type { MarketplaceRequest } from '@/types';

const STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Accepted', label: 'Accepted' },
  { value: 'Rejected', label: 'Rejected' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Cancelled', label: 'Cancelled' },
];

export default function RequestsPage() {
  const [searchParams] = useSearchParams();
  const listingFilter = searchParams.get('listing');
  const queryClient = useQueryClient();
  const { success, error: toastError, info } = useToast();

  const [view, setView] = useState<'received' | 'sent'>('received');
  const [statusTab, setStatusTab] = useState('all');
  const [cancelTarget, setCancelTarget] = useState<MarketplaceRequest | null>(null);

  const requestsQuery = useQuery({
    queryKey: queryKeys.requests.mine,
    queryFn: () => requestService.listMine(),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
    void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.sustainability.all });
    // Completing a transaction changes the linked item's lifecycle status, so the wardrobe list is
    // stale too — without this the item kept showing as available until a manual refresh.
    void queryClient.invalidateQueries({ queryKey: queryKeys.wardrobe.all });
  };

  const respondMutation = useMutation({
    mutationFn: async ({ request, status }: { request: MarketplaceRequest; status: 'Accepted' | 'Rejected' }) => {
      const updated = await requestService.respond(request.id, status);
      if (status === 'Accepted') {
        // Accepting opens a transaction record — it does not complete anything.
        await transactionService.openFromRequest(updated);
      }
      return updated;
    },
    onSuccess: (request) => {
      invalidate();
      if (request.status === 'Accepted') {
        success(
          'Request accepted',
          request.type === 'Resale Interest'
            ? 'A transaction has been opened. The buyer adds a delivery address, and you collect the cash when it arrives.'
            : 'A transaction has been opened. It stays active until someone marks it completed.',
        );
      } else {
        info('Request declined', `${request.requesterName} has been notified.`);
      }
    },
    onError: (error) =>
      toastError(
        'Could not respond to the request',
        error instanceof Error ? error.message : 'Please try again.',
      ),
  });

  const cancelMutation = useMutation({
    mutationFn: (request: MarketplaceRequest) => requestService.cancel(request.id),
    onSuccess: () => {
      invalidate();
      setCancelTarget(null);
      success('Request cancelled', 'The owner can no longer act on it.');
    },
    onError: (error) =>
      toastError('Could not cancel the request', error instanceof Error ? error.message : 'Try again.'),
  });

  const sent = requestsQuery.data?.sent ?? [];
  const received = requestsQuery.data?.received ?? [];

  const filteredReceived = useMemo(
    () =>
      received
        .filter((request) => (listingFilter ? request.listingId === listingFilter : true))
        .filter((request) => (statusTab === 'all' ? true : request.status === statusTab)),
    [received, listingFilter, statusTab],
  );

  const filteredSent = useMemo(
    () =>
      sent
        .filter((request) => (listingFilter ? request.listingId === listingFilter : true))
        .filter((request) => (statusTab === 'all' ? true : request.status === statusTab)),
    [sent, listingFilter, statusTab],
  );

  const activeList = view === 'received' ? filteredReceived : filteredSent;
  const pendingCount = received.filter((request) => request.status === 'Pending').length;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'ReWear', to: '/app' }, { label: 'My Requests' }]}
        title="My Requests"
        description="Requests you have received on your listings, and requests you have sent to other members."
        actions={
          <ButtonLink to="/app/marketplace" variant="outline">
            Browse marketplace
            <ArrowRight className="h-4 w-4" aria-hidden />
          </ButtonLink>
        }
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone="neutral" size="md">
            <Inbox className="h-3 w-3" aria-hidden />
            {received.length} received
          </Badge>
          <Badge tone="neutral" size="md">
            <Send className="h-3 w-3" aria-hidden />
            {sent.length} sent
          </Badge>
          {pendingCount > 0 && (
            <Badge tone="warning" size="md">
              <Clock className="h-3 w-3" aria-hidden />
              {pendingCount} awaiting your response
            </Badge>
          )}
          {listingFilter && (
            <Badge tone="forest" size="md">
              Filtered to one listing
              <Link to="/app/requests" className="ml-1 underline">
                clear
              </Link>
            </Badge>
          )}
        </div>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          items={[
            { value: 'received', label: 'Received', count: received.length, icon: <Inbox className="h-3.5 w-3.5" aria-hidden /> },
            { value: 'sent', label: 'Sent', count: sent.length, icon: <Send className="h-3.5 w-3.5" aria-hidden /> },
          ]}
          value={view}
          onChange={(value) => {
            setView(value as 'received' | 'sent');
            setStatusTab('all');
          }}
          variant="pill"
          ariaLabel="Request direction"
        />
        <p className="flex items-center gap-1.5 text-2xs text-muted">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
          Only listing owners can accept or decline. Only requesters can cancel.
        </p>
      </div>

      <div className="mb-4">
        <Tabs
          items={STATUS_TABS.map((tab) => ({
            ...tab,
            count:
              tab.value === 'all'
                ? (view === 'received' ? received : sent).length
                : (view === 'received' ? received : sent).filter((request) => request.status === tab.value)
                    .length,
          }))}
          value={statusTab}
          onChange={setStatusTab}
          ariaLabel="Filter requests by status"
        />
      </div>

      {requestsQuery.isLoading ? (
        <SkeletonRows count={4} />
      ) : requestsQuery.isError ? (
        <ErrorState
          title="Requests could not be loaded"
          description="There was a problem fetching your requests."
          onRetry={() => void requestsQuery.refetch()}
        />
      ) : activeList.length === 0 ? (
        view === 'received' ? (
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title={statusTab === 'all' ? 'No incoming requests yet' : `No ${statusTab.toLowerCase()} incoming requests`}
            description={
              statusTab === 'all'
                ? 'When someone requests one of your listings, it appears here for you to accept or decline.'
                : 'Try another status tab to see the rest of your requests.'
            }
            action={{ label: 'View my listings', to: '/app/listings' }}
            secondaryAction={{ label: 'Create a listing', to: '/app/marketplace/new' }}
          />
        ) : (
          <EmptyState
            icon={<Send className="h-6 w-6" />}
            title={statusTab === 'all' ? 'You have not sent any requests' : `No ${statusTab.toLowerCase()} sent requests`}
            description="Browse the marketplace and send a request for an exchange, donation, resale or repair."
            action={{ label: 'Explore the marketplace', to: '/app/marketplace' }}
          />
        )
      ) : (
        <div className="space-y-3">
          {activeList.map((request) => {
            const isOwnerView = view === 'received';
            const canRespond = isOwnerView && request.status === 'Pending';
            const canCancel = !isOwnerView && request.status === 'Pending';

            return (
              <Card key={request.id} className="p-3.5 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link to={`/app/marketplace/${request.listingId}`} className="shrink-0 focus-ring">
                    <SafeImage
                      src={request.listingImage}
                      alt={request.listingTitle}
                      wrapperClassName="h-20 w-16 rounded-xl"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={request.status} />
                      <ListingTypeBadge type={request.type} />
                      <span className="text-2xs text-muted-light">{relativeTime(request.createdAt)}</span>
                    </div>

                    <Link
                      to={`/app/marketplace/${request.listingId}`}
                      className="mt-1.5 block text-[0.9375rem] font-medium hover:text-forest focus-ring"
                    >
                      {request.listingTitle}
                    </Link>

                    <p className="mt-0.5 text-xs text-muted">
                      {isOwnerView ? (
                        <>
                          Request from <span className="font-medium text-ink">{request.requesterName}</span>
                        </>
                      ) : (
                        <>
                          Sent to <span className="font-medium text-ink">{request.ownerName}</span>
                        </>
                      )}{' '}
                      · {formatDate(request.createdAt)}
                    </p>

                    {request.message && (
                      <p className="mt-2 rounded-lg bg-cream px-2.5 py-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                        “{request.message}”
                      </p>
                    )}

                    {request.offeredItemName && (
                      <p className="mt-1.5 text-2xs text-muted">
                        Offered in exchange: <span className="font-medium text-ink">{request.offeredItemName}</span>
                      </p>
                    )}

                    {request.offerPrice ? (
                      <p className="mt-1.5 text-2xs text-muted">
                        Offered price:{' '}
                        <span className="font-medium text-ink">
                          {formatCurrency(request.offerPrice, 'BDT')}
                        </span>
                        {request.status === 'Accepted' &&
                          ' — accepted, so this is the amount the buyer pays from Transactions.'}
                      </p>
                    ) : null}

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {canRespond && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => respondMutation.mutate({ request, status: 'Accepted' })}
                            loading={
                              respondMutation.isPending &&
                              respondMutation.variables?.request.id === request.id &&
                              respondMutation.variables?.status === 'Accepted'
                            }
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden />
                            Accept request
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => respondMutation.mutate({ request, status: 'Rejected' })}
                            loading={
                              respondMutation.isPending &&
                              respondMutation.variables?.request.id === request.id &&
                              respondMutation.variables?.status === 'Rejected'
                            }
                          >
                            <X className="h-3.5 w-3.5" aria-hidden />
                            Decline
                          </Button>
                        </>
                      )}

                      {canCancel && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCancelTarget(request)}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden />
                          Cancel request
                        </Button>
                      )}

                      {request.status === 'Accepted' && (
                        <ButtonLink to="/app/transactions" size="sm" variant="subtle">
                          <ListChecks className="h-3.5 w-3.5" aria-hidden />
                          View transaction
                        </ButtonLink>
                      )}

                      <ButtonLink to={`/app/marketplace/${request.listingId}`} size="sm" variant="ghost">
                        View listing
                      </ButtonLink>
                    </div>

                    {isOwnerView && request.status !== 'Pending' && (
                      <p className="mt-2 text-2xs text-muted-light">
                        You {request.status === 'Accepted' ? 'accepted' : request.status.toLowerCase()} this
                        request {request.respondedAt ? relativeTime(request.respondedAt) : ''}.
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-5 rounded-xl border border-line bg-white p-4">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden />
          Accepting a request opens a transaction but does not complete it. A transaction is only
          marked complete when a participant confirms the handover actually happened.
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget);
        }}
        loading={cancelMutation.isPending}
        title="Cancel this request?"
        description={
          cancelTarget
            ? `Your ${cancelTarget.type.toLowerCase()} request for “${cancelTarget.listingTitle}” will be withdrawn. You can send a new request later.`
            : undefined
        }
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
      />
    </div>
  );
}
